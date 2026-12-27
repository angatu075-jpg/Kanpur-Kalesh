import { PLACES } from './city';
export const CHAT = ['Oye side de!', 'Customer mera tha!', 'Kanpur mein swagat hai 😂', 'Chai peene chalein?'];
export const spawnPoint = (id: number) => ({ x: PLACES[9][1] + ((id - 1) % 3 - 1) * 2, z: PLACES[9][2] + (id > 3 ? 2 : -2) });
