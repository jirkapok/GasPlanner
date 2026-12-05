/** Plain, DOM-free records mirroring the UDDF 3.2.1 subset used by Dugong. All values are in SI units. */

export interface UddfWaypoint {
    /** in meters */
    depth: number;
    /** in seconds */
    divetime: number;
    /** id of the mix switched to at this waypoint */
    switchMix?: string;
    /** waypoint carries data only a dive computer can measure (temperature, tank pressure, ...) */
    measured?: boolean;
}

export interface UddfMix {
    id: string;
    name?: string;
    /** fraction 0-1 */
    o2: number;
    /** fraction 0-1 */
    he: number;
}

export interface UddfTankData {
    /** not written, UDDF doesn't allow it on tankdata */
    id?: string;
    mixRef?: string;
    /** in m³ */
    volume?: number;
    /** in Pa */
    pressureBegin?: number;
    /** in m³/s */
    consumption?: number;
}

export interface UddfDive {
    id: string;
    tanks: UddfTankData[];
    plannedProfile?: UddfWaypoint[];
    samples?: UddfWaypoint[];
    diveMode?: string;
    decoModelRef?: string;
    /** in meters */
    altitude?: number;
    /** in seconds, undefined means infinite (first dive) */
    surfaceInterval?: number;
    /** Dugong application data payload (JSON) */
    applicationData?: string;
}

export interface UddfBuehlmann {
    id: string;
    /** fraction 0-1 */
    gfLow: number;
    /** fraction 0-1 */
    gfHigh: number;
}

export interface UddfGenerator {
    name: string;
    type: string;
    version: string;
    datetime?: string;
}

export interface UddfDocument {
    generator: UddfGenerator;
    mixes: UddfMix[];
    decoModels: UddfBuehlmann[];
    dives: UddfDive[];
}
