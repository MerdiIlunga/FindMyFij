import { getConnection } from '../connection';
import { defineZone } from './zone.model';
import { defineFij } from './fij.model';
import { defineMediaAsset } from './media-asset.model';
import { defineGalleryItem } from './gallery-item.model';
import { defineEvent } from './event.model';
import { defineEventImage } from './event-image.model';
let models: ReturnType<typeof registerModels> | undefined;
function registerModels() {
  const s = getConnection();
  const Zone = defineZone(s), Fij = defineFij(s), MediaAsset = defineMediaAsset(s);
  const GalleryItem = defineGalleryItem(s), Event = defineEvent(s), EventImage = defineEventImage(s);
  Zone.hasMany(Fij, { foreignKey: 'zone_id', as: 'fij' });
  Fij.belongsTo(Zone, { foreignKey: 'zone_id', as: 'zone' });
  MediaAsset.hasOne(GalleryItem, { foreignKey: 'media_id', as: 'galleryItem' });
  GalleryItem.belongsTo(MediaAsset, { foreignKey: 'media_id', as: 'media' });
  Event.belongsTo(MediaAsset, { foreignKey: 'cover_media_id', as: 'coverMedia' });
  MediaAsset.hasMany(Event, { foreignKey: 'cover_media_id', as: 'coveredEvents' });
  Event.hasMany(EventImage, { foreignKey: 'event_id', as: 'images' });
  EventImage.belongsTo(Event, { foreignKey: 'event_id', as: 'event' });
  EventImage.belongsTo(MediaAsset, { foreignKey: 'media_id', as: 'media' });
  MediaAsset.hasMany(EventImage, { foreignKey: 'media_id', as: 'eventImages' });
  return { Zone, Fij, MediaAsset, GalleryItem, Event, EventImage };
}
export function getModels() { models ??= registerModels(); return models; }
