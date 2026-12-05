import { UddfTankData } from './uddf.model';

export interface MappedTank {
    mixId: string;
    /** in m³ */
    volume?: number;
    /** in Pa */
    pressureBegin?: number;
    /** true, if the tank wasn't present in the file and needs default size and pressure */
    created: boolean;
}

export interface GasTankMapping {
    tanks: MappedTank[];
    /** index into tanks of the tank breathed for each used mix */
    tankIndexByMix: Map<string, number>;
    /** 'tankWithoutMix' | 'tankDropped' | 'mixWithoutTank' */
    warnings: string[];
}

/** Maps mixes used by a profile to tanks (spec §6a.5). */
export class GasTankMapper {
    public static map(tanks: UddfTankData[], usedMixIds: string[]): GasTankMapping {
        const result: GasTankMapping = { tanks: [], tankIndexByMix: new Map<string, number>(), warnings: [] };
        const linked = tanks.filter(t => t.mixRef);
        const linkedMixes = new Set(linked.map(t => t.mixRef));
        const freeMixes = usedMixIds.filter(m => !linkedMixes.has(m));

        for (const tank of tanks) {
            let mixId = tank.mixRef;

            if (!mixId) {
                mixId = freeMixes.shift();
                result.warnings.push(mixId ? 'tankWithoutMix' : 'tankDropped');
            }

            if (mixId) {
                GasTankMapper.add(result, { mixId, volume: tank.volume, pressureBegin: tank.pressureBegin, created: false });
            }
        }

        for (const mixId of usedMixIds) {
            if (!result.tankIndexByMix.has(mixId)) {
                GasTankMapper.add(result, { mixId, created: true });
                result.warnings.push('mixWithoutTank');
            }
        }

        return result;
    }

    private static add(result: GasTankMapping, tank: MappedTank): void {
        result.tanks.push(tank);

        if (!result.tankIndexByMix.has(tank.mixId)) {
            result.tankIndexByMix.set(tank.mixId, result.tanks.length - 1);
        }
    }
}
