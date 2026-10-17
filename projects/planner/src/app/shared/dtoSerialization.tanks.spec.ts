import { Tank } from 'scuba-physics';
import { DtoSerialization } from './dtoSerialization';
import { TankDto } from './serialization.model';

describe('DtoSerialization - Tanks', () => {
    it('round trips disabled tank', () => {
        const tank = Tank.createDefault();
        tank.id = 1;
        tank.enabled = false;
        const dto = DtoSerialization.fromTanks([{ id: 1, workingPressureBars: 200, tank }]);

        const loaded = DtoSerialization.toTanks(dto);

        expect(loaded[0].enabled).toBeFalse();
    });

    it('legacy tank without enabled flag loads as enabled', () => {
        const dto: TankDto = {
            id: 1, size: 15, workPressure: 200, startPressure: 200, gas: { fO2: 0.21, fHe: 0 }
        };

        const loaded = DtoSerialization.toTanks([dto]);

        expect(loaded[0].enabled).toBeTrue();
    });
});
