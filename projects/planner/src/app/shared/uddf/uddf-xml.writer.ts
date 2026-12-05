import { UddfDive, UddfDocument, UddfTankData, UddfWaypoint } from 'scuba-physics';

/** Serializes plain UDDF records to UDDF 3.2.1 XML, sections in compulsory order. */
export class UddfXmlWriter {
    public static readonly namespace = 'http://www.streit.cc/uddf/3.2/';
    public static readonly version = '3.2.1';
    private static readonly prolog = '<?xml version="1.0" encoding="UTF-8"?>';

    public static write(doc: UddfDocument): string {
        const xml = document.implementation.createDocument(UddfXmlWriter.namespace, 'uddf', null);
        const root = xml.documentElement;
        root.setAttribute('version', UddfXmlWriter.version);
        const add = (parent: Element, name: string, text?: string | number): Element => {
            const element = xml.createElementNS(UddfXmlWriter.namespace, name);
            if (text !== undefined) {
                element.textContent = String(text);
            }
            parent.appendChild(element);
            return element;
        };
        const ref = (parent: Element, name: string, id: string): void => {
            add(parent, name).setAttribute('ref', id);
        };

        const generator = add(root, 'generator');
        add(generator, 'name', doc.generator.name);
        add(generator, 'type', doc.generator.type);
        const manufacturer = add(generator, 'manufacturer');
        manufacturer.setAttribute('id', 'dugong');
        add(manufacturer, 'name', 'Dugong');
        add(generator, 'version', doc.generator.version);
        if (doc.generator.datetime) {
            add(generator, 'datetime', doc.generator.datetime);
        }

        const gases = add(root, 'gasdefinitions');
        doc.mixes.forEach(mix => {
            const element = add(gases, 'mix');
            element.setAttribute('id', mix.id);
            if (mix.name) {
                add(element, 'name', mix.name);
            }
            add(element, 'o2', mix.o2);
            add(element, 'he', mix.he);
        });

        if (doc.decoModels.length > 0) {
            const deco = add(root, 'decomodel');
            doc.decoModels.forEach(model => {
                const element = add(deco, 'buehlmann');
                element.setAttribute('id', model.id);
                add(element, 'gradientfactorhigh', model.gfHigh);
                add(element, 'gradientfactorlow', model.gfLow);
            });
        }

        const group = add(add(root, 'profiledata'), 'repetitiongroup');
        group.setAttribute('id', 'rg1');
        doc.dives.forEach(dive => UddfXmlWriter.writeDive(group, dive, add, ref, xml));

        return UddfXmlWriter.prolog + new XMLSerializer().serializeToString(xml);
    }

    private static writeDive(
        group: Element, dive: UddfDive,
        add: (parent: Element, name: string, text?: string | number) => Element,
        ref: (parent: Element, name: string, id: string) => void,
        xml: XMLDocument
    ): void {
        const element = add(group, 'dive');
        element.setAttribute('id', dive.id);
        const before = add(element, 'informationbeforedive');
        if (dive.decoModelRef) {
            ref(before, 'link', dive.decoModelRef);
        }
        const interval = add(before, 'surfaceintervalbeforedive');
        if (dive.surfaceInterval === undefined) {
            add(interval, 'infinity');
        } else {
            add(interval, 'passedtime', dive.surfaceInterval);
        }
        if (dive.altitude !== undefined) {
            add(before, 'altitude', dive.altitude);
        }
        if (dive.plannedProfile) {
            const planned = add(before, 'plannedprofile');
            planned.setAttribute('startmix', dive.plannedProfile[0]?.switchMix ?? '');
            planned.setAttribute('startdivemode', dive.diveMode ?? 'opencircuit');
            UddfXmlWriter.writeWaypoints(planned, dive.plannedProfile, add, ref);
        }

        if (dive.applicationData) {
            const dugong = add(add(element, 'applicationdata'), 'dugong');
            dugong.setAttribute('version', '1');
            dugong.appendChild(xml.createCDATASection(dive.applicationData));
        }

        if (dive.samples) {
            UddfXmlWriter.writeWaypoints(add(element, 'samples'), dive.samples, add, ref);
        }

        dive.tanks.forEach(tank => UddfXmlWriter.writeTank(element, tank, add, ref));
        const waypoints = dive.samples ?? dive.plannedProfile ?? [];
        const after = add(element, 'informationafterdive');
        add(after, 'greatestdepth', Math.max(0, ...waypoints.map(w => w.depth)));
        add(after, 'diveduration', waypoints[waypoints.length - 1]?.divetime ?? 0);
    }

    private static writeTank(
        dive: Element, tank: UddfTankData,
        add: (parent: Element, name: string, text?: string | number) => Element,
        ref: (parent: Element, name: string, id: string) => void
    ): void {
        const element = add(dive, 'tankdata');
        if (tank.mixRef) {
            ref(element, 'link', tank.mixRef);
        }
        if (tank.volume !== undefined) {
            add(element, 'tankvolume', tank.volume);
        }
        if (tank.pressureBegin !== undefined) {
            add(element, 'tankpressurebegin', tank.pressureBegin);
        }
        if (tank.consumption !== undefined) {
            add(element, 'breathingconsumptionvolume', tank.consumption);
        }
    }

    private static writeWaypoints(
        parent: Element, waypoints: UddfWaypoint[],
        add: (parent: Element, name: string, text?: string | number) => Element,
        ref: (parent: Element, name: string, id: string) => void
    ): void {
        waypoints.forEach(w => {
            const element = add(parent, 'waypoint');
            add(element, 'depth', w.depth);
            add(element, 'divetime', w.divetime);
            if (w.switchMix) {
                ref(element, 'switchmix', w.switchMix);
            }
        });
    }
}
