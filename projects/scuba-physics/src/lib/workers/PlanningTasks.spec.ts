import { Options } from '../algorithm/Options';
import { ProfileTissues } from '../algorithm/ProfileTissues';
import { Tank } from '../consumption/Tanks';
import { Diver } from '../consumption/Diver';
import { PlanFactory } from '../depths/PlanFactory';
import { DtoSerialization } from './DtoSerialization';
import { PlanningTasks } from './PlanningTasks';
import {
    ConsumptionRequestDto, DiveInfoRequestDto, ProfileRequestDto, ProfileResultDto
} from './serialization.model';

describe('PlanningTasks', () => {
    const options = new Options();
    const tank = Tank.createDefault();
    tank.id = 1;
    // no decompression dive, which still consumes gas
    const plan = PlanFactory.createPlan(18, 20, tank, options);

    // first dive of the day, as the planner sends it
    const request: ProfileRequestDto = {
        diveId: 1,
        tanks: DtoSerialization.fromTanks([{ id: 1, workingPressureBars: 0, tank: tank, enabled: true }]),
        plan: DtoSerialization.fromSegments(plan.items),
        options: DtoSerialization.fromOptions(options),
        diver: DtoSerialization.fromDiver(new Diver()),
        previousTissues: DtoSerialization.fromTissues(ProfileTissues.createAtSurface(0)),
        surfaceInterval: Number.POSITIVE_INFINITY
    };

    const profileResult: ProfileResultDto = PlanningTasks.calculateDecompression(request);

    const infoRequest: DiveInfoRequestDto = {
        ...request,
        eventOptions: { maxDensity: 5.7 },
        calculatedProfile: profileResult.profile.segments,
        calculatedTissues: profileResult.profile.finalTissues,
        previousCns: 0,
        previousCnsExposures: []
    };

    const consumptionRequest: ConsumptionRequestDto = {
        diveId: 1,
        isComplex: false,
        plan: request.plan,
        profile: profileResult.profile.segments,
        options: request.options,
        consumptionOptions: { diver: request.diver, primaryTankReserve: 30, stageTankReserve: 20 },
        tanks: request.tanks,
        previousTissues: request.previousTissues,
        surfaceInterval: request.surfaceInterval,
        rockBottomTime: 0
    };

    it('skips the maximum bottom time, when not needed', () => {
        const full = PlanningTasks.calculateConsumption(consumptionRequest);
        const result = PlanningTasks.calculateConsumption({ ...consumptionRequest, skipMaxTime: true });

        expect(full.maxTime).toBeGreaterThan(0);
        expect(result.maxTime).toBe(0);
        expect(result.tanks).toEqual(full.tanks);
        expect(result.timeToSurface).toBe(full.timeToSurface);
    });

    it('ascends to the surface in emergency, when the deco gas is switched at the maximum depth', () => {
        const air = Tank.createDefault();
        air.id = 1;
        const ean50 = new Tank(11, 200, 50);
        ean50.id = 2;
        const tanks = [air, ean50];
        const switched: ProfileRequestDto = {
            ...request,
            tanks: DtoSerialization.fromTanks(tanks.map(t => ({ id: t.id, workingPressureBars: 0, tank: t, enabled: true }))),
            plan: DtoSerialization.fromSegments(PlanFactory.createPlan(20, 40, air, options).items)
        };
        const profile = PlanningTasks.calculateDecompression(switched).profile.segments;

        const result = PlanningTasks.calculateConsumption({
            ...consumptionRequest, plan: switched.plan, profile: profile, tanks: switched.tanks
        });

        expect(result.emergencyAscent.at(-1)?.endDepth).toBe(0);
        expect(result.timeToSurface).toBeGreaterThan(5);
    });

    it('calculates the profile ending at the surface without errors', () => {
        expect(profileResult.profile.errors).toEqual([]);
        expect(profileResult.profile.segments.at(-1)?.endDepth).toBe(0);
    });

    it('dive info no deco limit is longer than the dive', () => {
        expect(PlanningTasks.diveInfo(infoRequest).noDeco).toBeGreaterThan(20);
    });

    it('consumption consumes gas from the tank', () => {
        expect(PlanningTasks.calculateConsumption(consumptionRequest).tanks[0].consumedVolume).toBeGreaterThan(0);
    });
});
