import { UddfXmlReader, UddfReadError } from './uddf-xml.reader';
import {
    measuredLog, noDives, notUddfRoot, notXml, plannedProfile,
    subsurfaceLike31, subsurfaceLike32, subsurfaceLikeNoNamespace
} from './fixtures/uddf.fixtures';

describe('UddfXmlReader', () => {
    const readError = (xml: string): string => {
        try {
            UddfXmlReader.read(xml);
        } catch (e) {
            return (e as UddfReadError).key;
        }
        return '';
    };

    it('reads namespaces the same way', () => {
        const plain = UddfXmlReader.read(subsurfaceLikeNoNamespace);
        expect(UddfXmlReader.read(subsurfaceLike32)).toEqual(plain);
        expect(UddfXmlReader.read(subsurfaceLike31)).toEqual(plain);
    });

    describe('subsurface like file', () => {
        const doc = UddfXmlReader.read(subsurfaceLike32);
        const dive = doc.dives[0];

        it('reads generator', () => {
            expect(doc.generator).toEqual({ name: 'Some Planner', type: 'logbook', version: '1.0' });
        });

        it('reads mixes', () => {
            expect(doc.mixes).toEqual([
                { id: 'mix(21/0)', name: 'Air', o2: 0.21, he: 0 },
                { id: 'mix(50/0)', name: 'EAN50', o2: 50, he: 0 }
            ]);
        });

        it('reads deco model', () => {
            expect(doc.decoModels).toEqual([{ id: 'gf', gfLow: 0.3, gfHigh: 0.85 }]);
            expect(dive.decoModelRef).toBe('gf');
        });

        it('reads tanks with and without mix link', () => {
            expect(dive.tanks).toEqual([
                { id: 't1', mixRef: 'mix(21/0)', volume: 0.012, pressureBegin: 20000000 },
                { id: 't2', volume: 0.007 }
            ]);
        });

        it('reads samples', () => {
            expect(dive.samples?.length).toBe(6);
            expect(dive.samples?.[0]).toEqual({ depth: 0, divetime: 0, switchMix: 'mix(21/0)' });
            expect(dive.samples?.[3]).toEqual({ depth: 6, divetime: 1500, switchMix: 'mix(50/0)' });
            expect(dive.plannedProfile).toBeUndefined();
        });

        it('reads altitude and infinite surface interval', () => {
            expect(dive.altitude).toBe(300);
            expect(dive.surfaceInterval).toBeUndefined();
        });
    });

    describe('planned profile', () => {
        const dive = UddfXmlReader.read(plannedProfile).dives[0];

        it('reads planned waypoints', () => {
            expect(dive.plannedProfile?.length).toBe(4);
            expect(dive.samples).toBeUndefined();
        });

        it('reads dive mode', () => {
            expect(dive.diveMode).toBe('opencircuit');
        });

        it('reads surface interval', () => {
            expect(dive.surfaceInterval).toBe(3600);
        });

        it('reads application data', () => {
            expect(dive.applicationData).toBe('{"a":1}');
        });
    });

    it('marks measured waypoints', () => {
        const samples = UddfXmlReader.read(measuredLog).dives[0].samples ?? [];
        expect(samples.map(s => !!s.measured)).toEqual([true, true, false]);
    });

    it('rejects not xml', () => {
        expect(readError(notXml)).toBe('uddf.notUddf');
    });

    it('rejects other root', () => {
        expect(readError(notUddfRoot)).toBe('uddf.notUddf');
    });

    it('rejects file without dives', () => {
        expect(readError(noDives)).toBe('uddf.noDives');
    });
});
