import { Time } from '../physics/Time';
import { GasFraction } from './Certification';

export const air: GasFraction = { fO2: 0.209, fHe: 0 };
export const ean32: GasFraction = { fO2: 0.32, fHe: 0 };
export const ean40: GasFraction = { fO2: 0.4, fHe: 0 };
export const ean50: GasFraction = { fO2: 0.5, fHe: 0 };
export const oxygen: GasFraction = { fO2: 1, fHe: 0 };
export const hypoxicNitrox: GasFraction = { fO2: 0.1, fHe: 0 };
export const trimix2135: GasFraction = { fO2: 0.21, fHe: 0.35 };
export const trimix1845: GasFraction = { fO2: 0.18, fHe: 0.45 };
export const trimix1555: GasFraction = { fO2: 0.15, fHe: 0.55 };

export const minutes = (count: number): number => Time.oneMinute * count;
