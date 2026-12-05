import { UddfDocument } from 'scuba-physics';
import { UddfXmlWriter } from './uddf-xml.writer';
import { UddfXmlReader } from './uddf-xml.reader';

describe('UddfXmlWriter', () => {
    const doc: UddfDocument = {
        generator: { name: 'Dugong Gas Planner', type: 'logbook', version: '0.13.0' },
        mixes: [
            { id: 'mix-21-0', name: 'Air', o2: 0.21, he: 0 },
            { id: 'mix-50-0', name: 'EAN50', o2: 0.5, he: 0 }
        ],
        decoModels: [{ id: 'dugong-gf-30-85', gfLow: 0.3, gfHigh: 0.85 }],
        dives: [{
            id: 'dive-1',
            tanks: [{ id: 'tank-1', mixRef: 'mix-21-0', volume: 0.015, pressureBegin: 20000000, consumption: 0.00033 }],
            diveMode: 'closedcircuit',
            decoModelRef: 'dugong-gf-30-85',
            altitude: 0,
            plannedProfile: [
                { depth: 0, divetime: 0, switchMix: 'mix-21-0' },
                { depth: 30, divetime: 120 },
                { depth: 0, divetime: 900 }
            ],
            samples: [
                { depth: 0, divetime: 0, switchMix: 'mix-21-0' },
                { depth: 30, divetime: 120 },
                { depth: 0, divetime: 900 }
            ],
            applicationData: '{"plan":[]}'
        }]
    };
    const xml = UddfXmlWriter.write(doc);

    it('writes prolog and namespace', () => {
        expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
        expect(xml).toContain('xmlns="http://www.streit.cc/uddf/3.2/"');
        expect(xml).toContain('version="3.2.1"');
    });

    it('writes sections in compulsory order', () => {
        const order = ['<generator', '<diver', '<gasdefinitions', '<decomodel', '<profiledata'].map(t => xml.indexOf(t));
        expect(order.every(i => i >= 0)).toBe(true);
        expect([...order].sort((a, b) => a - b)).toEqual(order);
    });

    it('writes application data as CDATA', () => {
        expect(xml).toContain('<dugong version="1"><![CDATA[{"plan":[]}]]></dugong>');
    });

    it('writes dive mode to planned profile', () => {
        expect(xml).toContain('startdivemode="closedcircuit"');
    });

    it('round trips through reader', () => {
        expect(UddfXmlReader.read(xml)).toEqual(doc);
    });
});
