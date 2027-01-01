import type { Photo } from '../../play/save.ts'
import { openCamera } from './camera.ts'
import { openClothes } from './clothes.ts'
import { openDesk } from './desk.ts'
import { openHarbour } from './harbour.ts'
import { openOutdoor } from './outdoor.ts'
import { openPassport } from './passport.ts'
import type { Shop } from './pieces.ts'
import { openAirport, openStation } from './travel.ts'
import './stores.css'

/** Everywhere in a town that sells something, by the id of its door */
export const storesFor = (
  shop: Shop,
  developed: (photos: Photo[], back: () => void) => void,
  openPage: (photo: Photo, back: () => void) => void,
): Record<string, () => void> => ({
  camera: () => openCamera(shop),
  clothes: () => openClothes(shop),
  outdoor: () => openOutdoor(shop),
  picture: () => openDesk({ ...shop, developed, openPage }),
  passport: () => openPassport(shop),
  airport: () => openAirport(shop),
  station: () => openStation(shop),
  harbour: () => openHarbour(shop),
})
