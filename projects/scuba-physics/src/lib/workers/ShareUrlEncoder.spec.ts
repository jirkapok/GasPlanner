import { Options } from '../algorithm/Options';
import { Diver } from '../consumption/Diver';
import { DtoSerialization } from './DtoSerialization';
import { ShareDiveDto, ShareUrlEncoder } from './ShareUrlEncoder';

describe('Share url encoder', () => {
    const air = { fO2: 0.21, fHe: 0 };
    const dive: ShareDiveDto = {
        tanks: [{ id: 1, size: 15, workPressure: 0, startPressure: 200, gas: air, enabled: true }],
        plan: [
            { startDepth: 0, endDepth: 30, duration: 102, tankId: 1, gas: air },
            { startDepth: 30, endDepth: 30, duration: 1098, tankId: 1, gas: air }
        ],
        diver: DtoSerialization.fromDiver(new Diver()),
        options: DtoSerialization.fromOptions(new Options())
    };

    it('encodes the dive in the application url format', () => {
        const query = ShareUrlEncoder.toQuery(dive, { isComplex: false, imperialUnits: false });
        expect(query).toMatch(/^t=1-15-0-200-0\.21-0&de=0-30-102-1,30-30-1098-1&di=20,30&o=/);
        expect(query.endsWith('&ao=0,0')).toBe(true);
        expect(query).not.toMatch(/&(r|si|rb)=/);
    });

    it('marks only disabled tanks', () => {
        const disabled = { ...dive, tanks: [{ ...dive.tanks[0], enabled: false }] };
        expect(ShareUrlEncoder.toDiveQuery(disabled)).toContain('t=1-15-0-200-0.21-0-0&');
    });

    it('writes surface interval and custom rock bottom time', () => {
        const query = ShareUrlEncoder.toDiveQuery({ ...dive, surfaceInterval: 3600, rockBottomTime: 600 });
        expect(query).toContain('&si=3600&rb=600');
    });
});
