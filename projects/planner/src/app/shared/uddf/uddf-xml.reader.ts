import {
    UddfBuehlmann, UddfDive, UddfDocument, UddfGenerator, UddfMix, UddfTankData, UddfWaypoint
} from 'scuba-physics';

export class UddfReadError extends Error {
    constructor(public readonly key: string) {
        super(key);
    }
}

/** Parses UDDF XML into plain records, ignoring namespaces (matches by localName). */
export class UddfXmlReader {
    private static readonly measuredElements = ['temperature', 'tankpressure', 'measuredpo2', 'heading', 'batterychargecondition'];

    public static read(xml: string): UddfDocument {
        const dom = new DOMParser().parseFromString(xml, 'application/xml');
        const root = dom.documentElement;
        if (dom.getElementsByTagName('parsererror').length > 0 || !root || root.localName !== 'uddf') {
            throw new UddfReadError('uddf.notUddf');
        }

        const diveElements = UddfXmlReader.descendants(root, 'dive')
            .filter(d => d.parentElement?.localName === 'repetitiongroup');
        if (diveElements.length === 0) {
            throw new UddfReadError('uddf.noDives');
        }

        return {
            generator: UddfXmlReader.readGenerator(root),
            mixes: UddfXmlReader.descendants(root, 'mix')
                .filter(m => m.parentElement?.localName === 'gasdefinitions')
                .map(m => UddfXmlReader.readMix(m)),
            decoModels: UddfXmlReader.descendants(root, 'buehlmann').map(b => UddfXmlReader.readBuehlmann(b)),
            dives: diveElements.map(d => UddfXmlReader.readDive(d))
        };
    }

    private static readGenerator(root: Element): UddfGenerator {
        const generator = UddfXmlReader.child(root, 'generator');
        return {
            name: UddfXmlReader.text(generator, 'name') ?? '',
            type: UddfXmlReader.text(generator, 'type') ?? '',
            version: UddfXmlReader.text(generator, 'version') ?? ''
        };
    }

    private static readMix(element: Element): UddfMix {
        const mix: UddfMix = {
            id: element.getAttribute('id') ?? '',
            o2: UddfXmlReader.number(element, 'o2') ?? 0,
            he: UddfXmlReader.number(element, 'he') ?? 0
        };
        const name = UddfXmlReader.text(element, 'name');
        if (name) {
            return { id: mix.id, name, o2: mix.o2, he: mix.he };
        }
        return mix;
    }

    private static readBuehlmann(element: Element): UddfBuehlmann {
        return {
            id: element.getAttribute('id') ?? '',
            gfLow: UddfXmlReader.number(element, 'gradientfactorlow') ?? 0,
            gfHigh: UddfXmlReader.number(element, 'gradientfactorhigh') ?? 0
        };
    }

    private static readDive(element: Element): UddfDive {
        const dive: UddfDive = {
            id: element.getAttribute('id') ?? '',
            tanks: UddfXmlReader.children(element, 'tankdata').map(t => UddfXmlReader.readTank(t))
        };
        const before = UddfXmlReader.child(element, 'informationbeforedive');
        if (before) {
            const link = UddfXmlReader.child(before, 'link');
            UddfXmlReader.assign(dive, 'decoModelRef', link?.getAttribute('ref') ?? undefined);
            UddfXmlReader.assign(dive, 'altitude', UddfXmlReader.number(before, 'altitude'));
            const interval = UddfXmlReader.child(before, 'surfaceintervalbeforedive');
            UddfXmlReader.assign(dive, 'surfaceInterval', interval ? UddfXmlReader.number(interval, 'passedtime') : undefined);
            const planned = UddfXmlReader.child(before, 'plannedprofile');
            UddfXmlReader.assign(dive, 'plannedProfile', planned ? UddfXmlReader.readWaypoints(planned) : undefined);
            UddfXmlReader.assign(dive, 'diveMode', planned?.getAttribute('startdivemode') ?? undefined);
        }

        const samples = UddfXmlReader.child(element, 'samples');
        UddfXmlReader.assign(dive, 'samples', samples ? UddfXmlReader.readWaypoints(samples) : undefined);
        const appData = UddfXmlReader.child(element, 'applicationdata');
        const dugong = appData ? UddfXmlReader.child(appData, 'dugong') ?? UddfXmlReader.child(appData, 'dive') : undefined;
        UddfXmlReader.assign(dive, 'applicationData', dugong?.textContent?.trim() || undefined);
        return dive;
    }

    private static readTank(element: Element): UddfTankData {
        const tank: UddfTankData = {};
        UddfXmlReader.assign(tank, 'id', element.getAttribute('id') ?? undefined);
        UddfXmlReader.assign(tank, 'mixRef', UddfXmlReader.child(element, 'link')?.getAttribute('ref') ?? undefined);
        UddfXmlReader.assign(tank, 'volume', UddfXmlReader.number(element, 'tankvolume'));
        UddfXmlReader.assign(tank, 'pressureBegin', UddfXmlReader.number(element, 'tankpressurebegin'));
        UddfXmlReader.assign(tank, 'consumption', UddfXmlReader.number(element, 'breathingconsumptionvolume'));
        return tank;
    }

    private static readWaypoints(parent: Element): UddfWaypoint[] {
        return UddfXmlReader.children(parent, 'waypoint').map(w => {
            const waypoint: UddfWaypoint = {
                depth: UddfXmlReader.number(w, 'depth') ?? 0,
                divetime: UddfXmlReader.number(w, 'divetime') ?? 0
            };
            UddfXmlReader.assign(waypoint, 'switchMix', UddfXmlReader.child(w, 'switchmix')?.getAttribute('ref') ?? undefined);
            const measured = UddfXmlReader.measuredElements.some(name => !!UddfXmlReader.child(w, name));
            UddfXmlReader.assign(waypoint, 'measured', measured ? true : undefined);
            return waypoint;
        });
    }

    /** Sets the property only when defined, so records compare equal regardless of source. */
    private static assign<T, K extends keyof T>(target: T, key: K, value: T[K] | undefined): void {
        if (value !== undefined) {
            target[key] = value;
        }
    }

    private static descendants(root: Element, localName: string): Element[] {
        return Array.from(root.getElementsByTagNameNS('*', localName));
    }

    private static children(parent: Element, localName: string): Element[] {
        return Array.from(parent.children).filter(c => c.localName === localName);
    }

    private static child(parent: Element | undefined, localName: string): Element | undefined {
        return parent ? UddfXmlReader.children(parent, localName)[0] : undefined;
    }

    private static text(parent: Element | undefined, localName: string): string | undefined {
        return UddfXmlReader.child(parent, localName)?.textContent?.trim();
    }

    private static number(parent: Element, localName: string): number | undefined {
        const text = UddfXmlReader.text(parent, localName);
        if (text === undefined || text === '') {
            return undefined;
        }
        const value = Number(text);
        return isNaN(value) ? undefined : value;
    }
}
