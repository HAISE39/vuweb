// Mock media IMVU khusus preview desain (dev-only).
import { roomMediaFixtures, userMediaFixture } from './data';

export interface ImvuRoomMedia {
  id: string;
  name: string;
  image: string;
  owner: string;
  occupancy: number;
  capacity: number;
}

export interface ImvuUserMedia {
  username: string;
  displayName: string;
  image: string;
  online: boolean;
  cid: string;
}

export function getImvuRoomMedia(imvuRoomId: string, fresh = false): Promise<ImvuRoomMedia | null> {
  void fresh;
  return Promise.resolve(roomMediaFixtures[imvuRoomId] ?? null);
}

export function getImvuUserMedia(username: string): Promise<ImvuUserMedia | null> {
  if (!username) return Promise.resolve(null);
  return Promise.resolve(userMediaFixture);
}
