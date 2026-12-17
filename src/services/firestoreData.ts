import {
  collection,
  deleteDoc,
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
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const MAX_IMAGE_LENGTH = 350000;

function sanitizeDocId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned && VALID_ID_REGEX.test(cleaned) ? cleaned : `unit-${Date.now()}`;
}

function sanitizeImage(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_IMAGE_LENGTH) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return undefined;
}

function formatTimestamp(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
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
        isCustom: typeof data.isCustom === 'boolean' ? data.isCustom : undefined,
        deleted: Boolean(data.deleted),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addFleetUnitInFirestore(input: CreateFleetUnitInput): Promise<string> {
  const id = sanitizeDocId(`unit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`);
  const path = `fleetUnits/${id}`;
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
  if (cleanImage) {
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
  if (patch.image !== undefined) {
    const cleanImage = sanitizeImage(patch.image);
    if (cleanImage) {
      payload.image = cleanImage;
    }
  }

  try {
    await setDoc(doc(db, 'fleetUnits', id), payload, {merge: true});
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearAllFleetUnitsInFirestore(ids: string[]): Promise<void> {
  const path = 'fleetUnits';
  if (ids.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const rawId of ids) {
      const id = sanitizeDocId(rawId);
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
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createInquiryInFirestore(input: CreateInquiryInput): Promise<string> {
  const colRef = collection(db, 'inquiries');
  const docRef = doc(colRef);
  const path = `inquiries/${docRef.id}`;

  const payload: Record<string, unknown> = {
    name: input.name.trim().slice(0, 120),
    phone: input.phone.trim().slice(0, 30),
    requestType: input.requestType === 'purchase' ? 'purchase' : 'inspection',
    status: 'new',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const company = input.company?.trim().slice(0, 120);
  const email = input.email?.trim().slice(0, 120);
  const model = input.model?.trim().slice(0, 160);
  const preferredDate = input.preferredDate?.trim().slice(0, 40);
  const message = input.message?.trim().slice(0, 500);

  if (company) payload.company = company;
  if (email) payload.email = email;
  if (model) payload.model = model;
  if (preferredDate) payload.preferredDate = preferredDate;
  if (message) payload.message = message;

  try {
    await setDoc(docRef, payload);
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchInquiriesFromFirestore(): Promise<FirestoreInquiry[]> {
  const path = 'inquiries';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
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
    });
  } catch (error) {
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
