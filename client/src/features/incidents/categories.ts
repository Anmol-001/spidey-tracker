import {
  CircleEllipsis,
  Construction,
  Droplets,
  Lightbulb,
  PawPrint,
  Trash2,
  TreeDeciduous,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import type { IncidentCategory } from './incident.types';

/** Icon and one-line hint for each civic issue type */
export const CATEGORY_DETAILS: Record<IncidentCategory, { icon: LucideIcon; hint: string }> = {
  roads: { icon: Construction, hint: 'Potholes, broken footpaths, damaged speed breakers' },
  garbage: { icon: Trash2, hint: 'Missed pickups, overflowing bins, dumping' },
  streetlights: { icon: Lightbulb, hint: 'Lights out, flickering or on all day' },
  water_supply: { icon: Droplets, hint: 'No water, low pressure, leaking pipes' },
  drainage: { icon: Waves, hint: 'Blocked drains, open manholes, waterlogging' },
  stray_animals: { icon: PawPrint, hint: 'Injured, aggressive or trapped animals' },
  trees: { icon: TreeDeciduous, hint: 'Fallen or dangerous trees and branches' },
  other: { icon: CircleEllipsis, hint: 'Anything else your ward should fix' },
};
