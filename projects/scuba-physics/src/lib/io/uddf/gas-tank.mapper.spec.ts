import { GasTankMapper } from './gas-tank.mapper';

describe('GasTankMapper', () => {
    const air = 'mix-21-0';
    const ean50 = 'mix-50-0';

    it('uses first linked tank per mix', () => {
        const result = GasTankMapper.map([
            { id: 't1', mixRef: air, volume: 0.012, pressureBegin: 20000000 },
            { id: 't2', mixRef: air, volume: 0.012, pressureBegin: 20000000 },
            { id: 't3', mixRef: ean50, volume: 0.007 }
        ], [air, ean50]);

        expect(result.tanks.length).toBe(3);
        expect(result.tankIndexByMix.get(air)).toBe(0);
        expect(result.tankIndexByMix.get(ean50)).toBe(2);
        expect(result.warnings).toEqual([]);
    });

    it('assigns unlinked tank to used mix without tank', () => {
        const result = GasTankMapper.map([
            { id: 't1', mixRef: air },
            { id: 't2' }
        ], [air, ean50]);

        expect(result.tanks[1].mixId).toBe(ean50);
        expect(result.tankIndexByMix.get(ean50)).toBe(1);
        expect(result.warnings).toEqual(['tankWithoutMix']);
    });

    it('drops unlinked tank when no mix is left', () => {
        const result = GasTankMapper.map([
            { id: 't1', mixRef: air },
            { id: 't2' }
        ], [air]);

        expect(result.tanks.length).toBe(1);
        expect(result.warnings).toEqual(['tankDropped']);
    });

    it('creates tank for used mix without tank', () => {
        const result = GasTankMapper.map([{ id: 't1', mixRef: air }], [air, ean50]);

        expect(result.tanks.length).toBe(2);
        expect(result.tanks[1]).toEqual({ mixId: ean50, created: true });
        expect(result.tankIndexByMix.get(ean50)).toBe(1);
        expect(result.warnings).toEqual(['mixWithoutTank']);
    });

    it('keeps linked tank of unused mix', () => {
        const result = GasTankMapper.map([
            { id: 't1', mixRef: air },
            { id: 't2', mixRef: ean50 }
        ], [air]);

        expect(result.tanks.length).toBe(2);
        expect(result.tanks[1].mixId).toBe(ean50);
        expect(result.warnings).toEqual([]);
    });
});
