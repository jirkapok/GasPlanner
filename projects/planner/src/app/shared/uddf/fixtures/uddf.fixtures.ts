/** Hand-written UDDF fixtures used only by specs. */

const body = `
<generator><name>Some Planner</name><type>logbook</type><version>1.0</version></generator>
<gasdefinitions>
  <mix id="mix(21/0)"><name>Air</name><o2>0.21</o2><he>0.00</he></mix>
  <mix id="mix(50/0)"><name>EAN50</name><o2>50</o2><he>0</he></mix>
</gasdefinitions>
<decomodel><buehlmann id="gf">
  <gradientfactorlow>0.3</gradientfactorlow><gradientfactorhigh>0.85</gradientfactorhigh></buehlmann></decomodel>
<profiledata><repetitiongroup id="rg1"><dive id="d1">
  <informationbeforedive>
    <link ref="gf"/>
    <altitude>300</altitude>
    <surfaceintervalbeforedive><infinity/></surfaceintervalbeforedive>
  </informationbeforedive>
  <tankdata id="t1"><link ref="mix(21/0)"/><tankvolume>0.012</tankvolume><tankpressurebegin>20000000</tankpressurebegin></tankdata>
  <tankdata id="t2"><tankvolume>0.007</tankvolume></tankdata>
  <samples>
    <waypoint><depth>0</depth><divetime>0</divetime><switchmix ref="mix(21/0)"/></waypoint>
    <waypoint><depth>30</depth><divetime>120</divetime></waypoint>
    <waypoint><depth>30</depth><divetime>1320</divetime></waypoint>
    <waypoint><depth>6</depth><divetime>1500</divetime><switchmix ref="mix(50/0)"/></waypoint>
    <waypoint><depth>6</depth><divetime>1800</divetime></waypoint>
    <waypoint><depth>0</depth><divetime>1860</divetime></waypoint>
  </samples>
</dive></repetitiongroup></profiledata>`;

export const subsurfaceLikeNoNamespace = `<?xml version="1.0" encoding="UTF-8"?><uddf version="3.2.0">${body}</uddf>`;
const prolog = '<?xml version="1.0" encoding="UTF-8"?>';
export const subsurfaceLike32 = `${prolog}<uddf xmlns="http://www.streit.cc/uddf/3.2/" version="3.2.0">${body}</uddf>`;
export const subsurfaceLike31 = `${prolog}<uddf xmlns="http://www.streit.cc/uddf/3.1/" version="3.1.0">${body}</uddf>`;

export const plannedProfile = `<?xml version="1.0" encoding="UTF-8"?>
<uddf version="3.2.1">
<generator><name>Planner</name><type>logbook</type><version>1</version></generator>
<gasdefinitions><mix id="air"><o2>0.21</o2><he>0</he></mix></gasdefinitions>
<profiledata><repetitiongroup id="rg"><dive id="p1">
  <informationbeforedive>
    <surfaceintervalbeforedive><passedtime>3600</passedtime></surfaceintervalbeforedive>
    <plannedprofile startmix="air" startdivemode="opencircuit">
      <waypoint><depth>0</depth><divetime>0</divetime><switchmix ref="air"/></waypoint>
      <waypoint><depth>20</depth><divetime>60</divetime></waypoint>
      <waypoint><depth>20</depth><divetime>1260</divetime></waypoint>
      <waypoint><depth>0</depth><divetime>1500</divetime></waypoint>
    </plannedprofile>
  </informationbeforedive>
  <applicationdata><dugong version="1"><![CDATA[{"a":1}]]></dugong></applicationdata>
</dive></repetitiongroup></profiledata>
</uddf>`;

export const measuredLog = `<?xml version="1.0" encoding="UTF-8"?>
<uddf version="3.2.1">
<generator><name>DC</name><type>divecomputer</type><version>1</version></generator>
<gasdefinitions><mix id="air"><o2>0.21</o2></mix></gasdefinitions>
<profiledata><repetitiongroup id="rg"><dive id="l1">
  <samples>
    <waypoint><depth>0</depth><divetime>0</divetime><switchmix ref="air"/><temperature>290</temperature></waypoint>
    <waypoint><depth>10</depth><divetime>2</divetime><tankpressure>20000000</tankpressure></waypoint>
    <waypoint><depth>0</depth><divetime>4</divetime></waypoint>
  </samples>
</dive></repetitiongroup></profiledata>
</uddf>`;

export const noDives = '<?xml version="1.0"?><uddf version="3.2.1"><generator><name>x</name></generator></uddf>';
export const notUddfRoot = '<?xml version="1.0"?><gpx></gpx>';
export const notXml = 'this is <not xml';

/** Dive computer like samples every 2 seconds, without measured data */
const shearwaterSamples = (): string => {
    const waypoints: string[] = [];
    for (let time = 0; time <= 240; time += 2) {
        const depth = time < 120 ? time / 10 : (240 - time) / 10;
        waypoints.push(`<waypoint><depth>${depth}</depth><divetime>${time}</divetime></waypoint>`);
    }
    return waypoints.join('');
};

const shearwaterDive = (id: string): string => `<dive id="${id}">
  <tankdata id="t-${id}"><tankvolume>0.011</tankvolume><tankpressurebegin>20700000</tankpressurebegin></tankdata>
  <samples>${shearwaterSamples()}</samples>
</dive>`;

const planDive = (id: string): string => `<dive id="${id}">
  <tankdata id="t-${id}"><link ref="ean32"/><tankvolume>0.012</tankvolume><tankpressurebegin>20000000</tankpressurebegin></tankdata>
  <samples>
    <waypoint><depth>0</depth><divetime>0</divetime><switchmix ref="ean32"/></waypoint>
    <waypoint><depth>25</depth><divetime>90</divetime></waypoint>
    <waypoint><depth>25</depth><divetime>1290</divetime></waypoint>
    <waypoint><depth>0</depth><divetime>1440</divetime></waypoint>
  </samples>
</dive>`;

const header = `<?xml version="1.0" encoding="UTF-8"?>
<uddf xmlns="http://www.streit.cc/uddf/3.2/" version="3.2.0">
<generator><name>Shearwater Cloud</name><type>divecomputer</type><version>2</version></generator>
<gasdefinitions><mix id="ean32"><name>EAN32</name><o2>0.32</o2><he>0</he></mix></gasdefinitions>`;

export const shearwaterLike = `${header}
<profiledata><repetitiongroup id="rg">${shearwaterDive('s1')}</repetitiongroup></profiledata></uddf>`;

export const mixedPlanAndLog = `${header}
<profiledata><repetitiongroup id="rg">${planDive('p1')}${shearwaterDive('s1')}</repetitiongroup></profiledata></uddf>`;

export const onePlan = `${header.replace('divecomputer', 'logbook')}
<profiledata><repetitiongroup id="rg">${planDive('p1')}</repetitiongroup></profiledata></uddf>`;
