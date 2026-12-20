import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type {CategoryId} from '../data/fleet';
import {db, handleFirestoreError, OperationType} from '../firebase';
import firebaseConfig from '../../firebase-applet-config.json';

export interface FirestoreFleetOverride {
  id: string;
  nameAr?: string;
  nameEn?: string;
  category?: CategoryId;
  year?: number;
  price?: number;
  power?: number;
  payload?: number;
  mileage?: number;
  stock?: number;
  status?: 'available' | 'reserved' | 'sold';
  image?: string;
  images?: string[];
  isCustom?: boolean;
  deleted: boolean;
}

export interface FirestoreInquiry {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  model: string;
  requestType: 'inspection' | 'purchase';
  preferredDate: string;
  message: string;
  status: 'new' | 'confirmed' | 'rejected' | 'contacted' | 'booked' | 'closed';
  createdAt: string;
}

export interface CreateInquiryInput {
  name: string;
  company?: string;
  phone: string;
  email?: string;
  model?: string;
  requestType: 'inspection' | 'purchase';
  preferredDate?: string;
  message?: string;
}

export interface CreateFleetUnitInput {
  nameAr: string;
  nameEn?: string;
  category: CategoryId;
  year: number;
  price: number;
  power: number;
  payload: number;
  mileage: number;
  stock: number;
  image?: string;
  images?: string[];
}

export const MAX_UNIT_IMAGES = 6;
export const MAX_MULTI_IMAGE_LENGTH = 140000;

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const MAX_IMAGE_LENGTH = 350000;

function sanitizeDocId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned && VALID_ID_REGEX.test(cleaned) ? cleaned : `unit-${Date.now()}`;
}

function sanitizeImage(value?: string, maxLen = MAX_IMAGE_LENGTH): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return undefined;
}

function sanitizeImages(values?: string[]): string[] {
  if (!Array.isArray(values)) return [];
  const out: string[] = [];
  for (const val of values) {
    if (out.length >= MAX_UNIT_IMAGES) break;
    if (typeof val !== 'string') continue;
    const clean = sanitizeImage(val, MAX_MULTI_IMAGE_LENGTH);
    if (clean) out.push(clean);
  }
  return out;
}

function formatTimestamp(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

type RestFieldValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  arrayValue?: {
    values?: RestFieldValue[];
  };
};

function readRestString(field?: RestFieldValue): string | undefined {
  return typeof field?.stringValue === 'string' ? field.stringValue : undefined;
}

function readRestStringArray(field?: RestFieldValue): string[] | undefined {
  const values = field?.arrayValue?.values;
  if (!Array.isArray(values)) return undefined;
  const list = values
    .map((item) => readRestString(item))
    .filter((item): item is string => Boolean(item));
  return list.length > 0 ? list.slice(0, MAX_UNIT_IMAGES) : undefined;
}

function readRestNumber(field?: RestFieldValue): number | undefined {
  if (typeof field?.doubleValue === 'number') return field.doubleValue;
  if (typeof field?.integerValue === 'string') {
    const parsed = Number(field.integerValue);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

async function fetchFleetOverridesViaRest(): Promise<FirestoreFleetOverride[]> {
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents:runQuery?key=${firebaseConfig.apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      structuredQuery: {
        from: [{collectionId: 'fleetUnits'}],
        limit: 100,
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`REST query failed with status ${res.status}`);
  }
  const rows = (await res.json()) as Array<{
    document?: {name?: string; fields?: Record<string, RestFieldValue>};
  }>;
  return rows
    .filter((row) => row.document?.fields)
    .map((row) => {
      const fields = row.document!.fields!;
      const docName = row.document!.name || '';
      const docId = docName.split('/').pop() || '';
      return {
        id: readRestString(fields.id) || docId,
        nameAr: readRestString(fields.nameAr),
        nameEn: readRestString(fields.nameEn),
        category: readRestString(fields.category) as CategoryId | undefined,
        year: readRestNumber(fields.year),
        price: readRestNumber(fields.price),
        power: readRestNumber(fields.power),
        payload: readRestNumber(fields.payload),
        mileage: readRestNumber(fields.mileage),
        stock: readRestNumber(fields.stock),
        status: readRestString(fields.status) as FirestoreFleetOverride['status'] | undefined,
        image: readRestString(fields.image),
        images: readRestStringArray(fields.images),
        isCustom: typeof fields.isCustom?.booleanValue === 'boolean' ? fields.isCustom.booleanValue : undefined,
        deleted: Boolean(fields.deleted?.booleanValue),
      };
    });
}

function isTransientOfflineError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('timeout') ||
    msg.includes('deadline') ||
    msg.includes('could not reach') ||
    msg.includes('respond within')
  );
}

export async function fetchFleetOverrides(): Promise<FirestoreFleetOverride[]> {
  const path = 'fleetUnits';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: typeof data.id === 'string' ? data.id : d.id,
        nameAr: typeof data.nameAr === 'string' ? data.nameAr : undefined,
        nameEn: typeof data.nameEn === 'string' ? data.nameEn : undefined,
        category: data.category as CategoryId | undefined,
        year: typeof data.year === 'number' ? data.year : undefined,
        price: typeof data.price === 'number' ? data.price : undefined,
        power: typeof data.power === 'number' ? data.power : undefined,
        payload: typeof data.payload === 'number' ? data.payload : undefined,
        mileage: typeof data.mileage === 'number' ? data.mileage : undefined,
        stock: typeof data.stock === 'number' ? data.stock : undefined,
        status: data.status as FirestoreFleetOverride['status'] | undefined,
        image: typeof data.image === 'string' ? data.image : undefined,
        images: Array.isArray(data.images)
          ? data.images
              .filter((item): item is string => typeof item === 'string' && item.length > 0)
              .slice(0, MAX_UNIT_IMAGES)
          : undefined,
        isCustom: typeof data.isCustom === 'boolean' ? data.isCustom : undefined,
        deleted: Boolean(data.deleted),
      };
    });
  } catch (error) {
    if (isTransientOfflineError(error)) {
      try {
        return await fetchFleetOverridesViaRest();
      } catch {
        // Fall through to structured error handler below
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addFleetUnitInFirestore(input: CreateFleetUnitInput): Promise<string> {
  const id = sanitizeDocId(`unit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const path = `fleetUnits/${id}`;
  const cleanImages = sanitizeImages(input.images);
  const cleanImage = sanitizeImage(input.image);

  const payload: Record<string, unknown> = {
    id,
    nameAr: input.nameAr.trim().slice(0, 140),
    nameEn: (input.nameEn || input.nameAr).trim().slice(0, 140),
    category: input.category,
    year: Math.min(2035, Math.max(1990, Math.round(input.year || 2021))),
    price: Math.min(1000000000, Math.max(1, Math.round(input.price || 1))),
    power: Math.min(5000, Math.max(0, Math.round(input.power || 0))),
    payload: Math.min(1000, Math.max(0, Math.round(input.payload || 0))),
    mileage: Math.min(10000000, Math.max(0, Math.round(input.mileage || 0))),
    stock: Math.min(1000, Math.max(0, Math.round(input.stock ?? 1))),
    status: 'available',
    isCustom: true,
    deleted: false,
    updatedAt: serverTimestamp(),
  };
  if (cleanImages.length > 0) {
    // Store gallery solely in `images` to avoid duplicating large data URLs under the 1MB doc limit
    payload.images = cleanImages;
  } else if (cleanImage) {
    payload.image = cleanImage;
  }

  try {
    await setDoc(doc(db, 'fleetUnits', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFleetUnitInFirestore(
  rawId: string,
  patch: {
    price?: number;
    status?: 'available' | 'reserved' | 'sold';
    image?: string;
    images?: string[];
    deleted?: boolean;
  }
): Promise<void> {
  const id = sanitizeDocId(rawId);
  const path = `fleetUnits/${id}`;
  const payload: Record<string, unknown> = {
    id,
    deleted: patch.deleted ?? false,
    updatedAt: serverTimestamp(),
  };

  if (typeof patch.price === 'number' && Number.isFinite(patch.price) && patch.price > 0) {
    payload.price = Math.min(1000000000, Math.round(patch.price));
  }
  if (patch.status) {
    payload.status = patch.status;
  }
  if (patch.images !== undefined) {
    const cleanImages = sanitizeImages(patch.images);
    if (cleanImages.length > 0) {
      payload.images = cleanImages;
      payload.image = deleteField();
    } else {
      payload.images = deleteField();
      payload.image = deleteField();
    }
  } else if (patch.image !== undefined) {
    const cleanImage = sanitizeImage(patch.image);
    if (cleanImage) {
      payload.image = cleanImage;
      payload.images = deleteField();
    }
  }

  try {
    await setDoc(doc(db, 'fleetUnits', id), payload, {merge: true});
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFleetUnitInFirestore(rawId: string, isCustom?: boolean): Promise<void> {
  const id = sanitizeDocId(rawId);
  const path = `fleetUnits/${id}`;
  try {
    if (isCustom) {
      await deleteDoc(doc(db, 'fleetUnits', id));
    } else {
      await setDoc(
        doc(db, 'fleetUnits', id),
        {
          id,
          deleted: true,
          updatedAt: serverTimestamp(),
        },
        {merge: true}
      );
    }
  } catch (error) {
    handleFirestoreError(error, isCustom ? OperationType.DELETE : OperationType.WRITE, path);
  }
}

export async function clearAllFleetUnitsInFirestore(
  units: Array<{id: string; isCustom?: boolean}>
): Promise<void> {
  const path = 'fleetUnits';
  if (units.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const unit of units) {
      const id = sanitizeDocId(unit.id);
      if (unit.isCustom) {
        batch.delete(doc(db, 'fleetUnits', id));
      } else {
        batch.set(
          doc(db, 'fleetUnits', id),
          {
            id,
            deleted: true,
            updatedAt: serverTimestamp(),
          },
          {merge: true}
        );
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function createInquiryViaRest(
  docId: string,
  fields: {
    name: string;
    phone: string;
    requestType: 'inspection' | 'purchase';
    company?: string;
    email?: string;
    model?: string;
    preferredDate?: string;
    message?: string;
  }
): Promise<void> {
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents:commit?key=${firebaseConfig.apiKey}`;
  const documentPath = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/inquiries/${docId}`;
  const restFields: Record<string, {stringValue: string}> = {
    name: {stringValue: fields.name},
    phone: {stringValue: fields.phone},
    requestType: {stringValue: fields.requestType},
    status: {stringValue: 'new'},
  };
  if (fields.company) restFields.company = {stringValue: fields.company};
  if (fields.email) restFields.email = {stringValue: fields.email};
  if (fields.model) restFields.model = {stringValue: fields.model};
  if (fields.preferredDate) restFields.preferredDate = {stringValue: fields.preferredDate};
  if (fields.message) restFields.message = {stringValue: fields.message};

  const res = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: documentPath,
            fields: restFields,
          },
          updateTransforms: [
            {fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME'},
            {fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME'},
          ],
          currentDocument: {exists: false},
        },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`REST inquiry create failed with status ${res.status}`);
  }
}

export async function createInquiryInFirestore(input: CreateInquiryInput): Promise<string> {
  const colRef = collection(db, 'inquiries');
  const docRef = doc(colRef);
  const path = `inquiries/${docRef.id}`;

  const name = input.name.trim().slice(0, 120);
  const phone = input.phone.trim().slice(0, 30);
  const requestType: 'inspection' | 'purchase' =
    input.requestType === 'purchase' ? 'purchase' : 'inspection';
  const company = input.company?.trim().slice(0, 120);
  const email = input.email?.trim().slice(0, 120);
  const model = input.model?.trim().slice(0, 160);
  const preferredDate = input.preferredDate?.trim().slice(0, 40);
  const message = input.message?.trim().slice(0, 500);

  const payload: Record<string, unknown> = {
    name,
    phone,
    requestType,
    status: 'new',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (company) payload.company = company;
  if (email) payload.email = email;
  if (model) payload.model = model;
  if (preferredDate) payload.preferredDate = preferredDate;
  if (message) payload.message = message;

  try {
    await setDoc(docRef, payload);
    return docRef.id;
  } catch (error) {
    if (isTransientOfflineError(error)) {
      try {
        await createInquiryViaRest(docRef.id, {
          name,
          phone,
          requestType,
          company,
          email,
          model,
          preferredDate,
          message,
        });
        return docRef.id;
      } catch {
        // Fall through to structured error handler
      }
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchInquiriesFromFirestore(): Promise<FirestoreInquiry[]> {
  const path = 'inquiries';
  const mapDoc = (d: {id: string; data: () => Record<string, unknown>}): FirestoreInquiry => {
    const data = d.data();
    return {
      id: d.id,
      name: typeof data.name === 'string' ? data.name : '',
      company: typeof data.company === 'string' ? data.company : '',
      phone: typeof data.phone === 'string' ? data.phone : '',
      email: typeof data.email === 'string' ? data.email : '',
      model: typeof data.model === 'string' ? data.model : '',
      requestType: data.requestType === 'purchase' ? 'purchase' : 'inspection',
      preferredDate: typeof data.preferredDate === 'string' ? data.preferredDate : '',
      message: typeof data.message === 'string' ? data.message : '',
      status: (data.status as FirestoreInquiry['status']) || 'new',
      createdAt: formatTimestamp(data.createdAt),
    };
  };

  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map(mapDoc);
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (msg.includes('index') || msg.includes('failed-precondition')) {
      try {
        const fallbackSnap = await getDocs(query(collection(db, path), limit(200)));
        return fallbackSnap.docs
          .map(mapDoc)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      } catch {
        // Fall through
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateInquiryStatusInFirestore(
  id: string,
  status: FirestoreInquiry['status']
): Promise<void> {
  const path = `inquiries/${id}`;
  try {
    await updateDoc(doc(db, 'inquiries', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInquiryFromFirestore(id: string): Promise<void> {
  const path = `inquiries/${id}`;
  try {
    await deleteDoc(doc(db, 'inquiries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function emptyRejectedInquiriesInFirestore(ids: string[]): Promise<void> {
  const path = 'inquiries';
  if (ids.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const id of ids) {
      batch.delete(doc(db, 'inquiries', id));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
