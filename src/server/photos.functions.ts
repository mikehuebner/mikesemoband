// The server functions the home page and /backstage call for members and photos.
// The work is in src/server/photos.ts; this file checks who's asking and the input shapes.
import { createServerFn } from '@tanstack/react-start';

import { isPhotoId, MAX_TEXT } from '@/lib/photos';
import { band, sameOrigin } from '@/server/guard';
import {
  addMember,
  addPhoto,
  backstageMembers,
  backstagePhotos,
  editMember,
  editPhoto,
  homeMedia,
  moveMember,
  movePhoto,
  removeMember,
  removePhoto,
  restorePhoto,
} from '@/server/photos';

const bad = () => new Error('Malformed request.');
const obj = (d: unknown) => {
  if (typeof d !== 'object' || d === null) throw bad();
  return d as Record<string, unknown>;
};
const text = (v: unknown) => {
  if (typeof v !== 'string' || v.length > MAX_TEXT) throw bad();
  return v.trim();
};
const photoId = (v: unknown) => {
  if (typeof v !== 'string' || !isPhotoId(v)) throw bad();
  return v;
};
const memberId = (v: unknown) => {
  if (!Number.isInteger(v)) throw bad();
  return v as number;
};
const step = (v: unknown) => {
  if (v !== 1 && v !== -1) throw bad();
  return v;
};

export const homeMediaFn = createServerFn({ method: 'GET' }).handler(() => homeMedia());

export const photosFn = createServerFn({ method: 'GET' }).handler(async () => {
  await band();
  return backstagePhotos();
});

export const membersFn = createServerFn({ method: 'GET' }).handler(async () => {
  await band();
  return backstageMembers();
});

// A photo already shrunk to a JPEG on the phone, for the pile or (with `member`) for a member.
export const uploadPhotoFn = createServerFn({ method: 'POST' })
  .validator((d: unknown) => {
    if (!(d instanceof FormData)) throw bad();
    const file = d.get('photo');
    const member = d.get('member');
    if (!(file instanceof File)) throw bad();
    if (member === null) return { file, member: null };
    return { file, member: memberId(Number(member)) };
  })
  .handler(async ({ data }) => {
    sameOrigin();
    await band();
    return addPhoto(data.file, data.member);
  });

export type PhotoChange =
  | { id: string; caption: string; alt: string }
  | { id: string; move: 1 | -1 }
  | { id: string; remove: true }
  | { id: string; restore: true };

export const savePhotoFn = createServerFn({ method: 'POST' })
  .validator((d: unknown): PhotoChange => {
    const o = obj(d);
    const id = photoId(o.id);
    if ('caption' in o) return { id, caption: text(o.caption), alt: text(o.alt) };
    if ('move' in o) return { id, move: step(o.move) };
    if (o.remove === true) return { id, remove: true };
    if (o.restore === true) return { id, restore: true };
    throw bad();
  })
  .handler(async ({ data }) => {
    sameOrigin();
    await band();
    if ('caption' in data) return editPhoto(data.id, data.caption, data.alt);
    if ('move' in data) return movePhoto(data.id, data.move);
    if ('remove' in data) return removePhoto(data.id);
    return restorePhoto(data.id);
  });

export type MemberChange =
  | { name: string; role: string }
  | { id: number; name: string; role: string }
  | { id: number; move: 1 | -1 }
  | { id: number; remove: true };

export const saveMemberFn = createServerFn({ method: 'POST' })
  .validator((d: unknown): MemberChange => {
    const o = obj(d);
    if (!('id' in o)) return named(o);
    const id = memberId(o.id);
    if ('name' in o) return { id, ...named(o) };
    if ('move' in o) return { id, move: step(o.move) };
    if (o.remove === true) return { id, remove: true };
    throw bad();
  })
  .handler(async ({ data }) => {
    sameOrigin();
    await band();
    if (!('id' in data)) return addMember(data.name, data.role);
    if ('name' in data) return editMember(data.id, data.name, data.role);
    if ('move' in data) return moveMember(data.id, data.move);
    return removeMember(data.id);
  });

function named(o: Record<string, unknown>) {
  const name = text(o.name);
  const role = text(o.role);
  if (!name) throw bad();
  return { name, role };
}
