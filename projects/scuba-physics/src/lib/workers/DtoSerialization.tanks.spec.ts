import { Segment } from '../depths/Segments';
import { StandardGases } from '../gases/StandardGases';
import { Tank } from '../consumption/Tanks';
import { DtoSerialization } from './DtoSerialization';

describe('DtoSerialization - Tanks', () => {
    const createTank = (id: number): Tank => {
        const tank = Tank.createDefault();
        tank.id = id;
        return tank;
    };

    it('serializes enabled flag of the bound tank', () => {
        const dto = DtoSerialization.fromTanks([{ id: 1, workingPressureBars: 200, tank: createTank(1), enabled: false }]);
        expect(dto[0].enabled).toBe(false);
    });

    it('keeps ids of tanks with gaps', () => {
        const loaded = DtoSerialization.toTanks(DtoSerialization.fromTanks([
            { id: 1, workingPressureBars: 200, tank: createTank(1), enabled: true },
            { id: 3, workingPressureBars: 200, tank: createTank(3), enabled: true }
        ]));
        expect(loaded.map(t => t.id)).toEqual([1, 3]);
    });

    it('assigns segment tank by id, not by position', () => {
        const tanks = [createTank(1), createTank(3)];
        const segment = new Segment(0, 20, StandardGases.air, 60);
        segment.tank = tanks[1];
        const dto = DtoSerialization.fromSegments([segment]);

        const loaded = DtoSerialization.toSegments(dto, tanks);

        expect(loaded[0].tank).toBe(tanks[1]);
    });
});
