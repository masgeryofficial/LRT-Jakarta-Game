import heroSkylineImg from '../../assets/images/lrt_hero_skyline_1798855290031.jpg';
import trainJabodebekImg from '../../assets/images/train_jabodebek_inka_1798855289008.jpg';
import trainJakartaImg from '../../assets/images/train_jakarta_hyundai_1798855289491.jpg';
import stationElevatedImg from '../../assets/images/station_elevated_modern_1798855289886.jpg';
import stationCbdImg from '../../assets/images/station_cbd_interchange_1798855290139.jpg';
import cabDriverImg from '../../assets/images/cab_driver_realistic_1798855290409.jpg';
import { StationDef, TrainId } from '../types';

export const VISUAL_ASSETS = {
  heroSkyline: heroSkylineImg,
  cabDriver: cabDriverImg,
  trains: {
    jabodebek_inka: trainJabodebekImg,
    jakarta_hyundai: trainJakartaImg,
  } as Record<TrainId, string>,
  stations: {
    elevated: stationElevatedImg,
    cbd: stationCbdImg,
  },
};

export function getTrainPhoto(trainId: TrainId): string {
  return VISUAL_ASSETS.trains[trainId];
}

export function getStationPhoto(station: StationDef): string {
  if (
    station.archetype === 'cbd_glass' ||
    station.archetype === 'transit_arch' ||
    station.structureType === 'transit_bawah_tanah'
  ) {
    return VISUAL_ASSETS.stations.cbd;
  }
  return VISUAL_ASSETS.stations.elevated;
}
