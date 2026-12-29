import fixtures from '../../../../dugong-mcp/fixtures/shareUrls.json';
import { PlanUrlSerialization } from './PlanUrlSerialization';
import { Preferences } from './preferences';
import { UnitConversion } from './UnitConversion';
import { ViewStates } from './viewStates';
import { ViewSwitchService } from './viewSwitchService';
import { ReloadDispatcher } from './reloadDispatcher';
import { DiveSchedules } from './dive.schedules';
import { englishCircuitNames } from './circuit-names.testing';
import { SettingsNormalizationService } from './settings-normalization.service';
import { ApplicationSettingsService } from './ApplicationSettings';
import { QuizService } from './learn/quiz.service';
import { LanguageService } from './language.service';

/** Links created by the AI integration (see projects/dugong-mcp) need to open the same dive */
describe('Url Serialization of AI integration links', () => {
    const createSut = () => {
        const units = new UnitConversion();
        const schedules = new DiveSchedules(units, new ReloadDispatcher(), englishCircuitNames());
        const viewSwitch = new ViewSwitchService(schedules);
        const appSettings = new ApplicationSettingsService(units);
        const language = { currentLanguage: 'en', setLanguage: () => { /* noop */ } } as unknown as LanguageService;
        const preferences = new Preferences(viewSwitch, units, schedules, appSettings, new ViewStates(), new QuizService(), language);
        const normalization = new SettingsNormalizationService(units, appSettings, schedules);
        const urlSerialization = new PlanUrlSerialization(viewSwitch, units, normalization, schedules, appSettings, preferences);
        schedules.dives[0].depths.setSimple();
        return { schedules, viewSwitch, urlSerialization };
    };

    it.each(fixtures)('loads the same dive: $name', ({ input, url }) => {
        const query = url.substring(url.indexOf('?') + 1);
        const params = new URLSearchParams(query);
        const sut = createSut();

        sut.urlSerialization.fromUrl(query);

        const segments = sut.schedules.selectedDepths.segments
            .map(s => `${s.startDepth}-${s.endDepth}-${s.duration}-${s.tank?.id}`)
            .join(',');
        expect(segments).toBe(params.get('de'));

        const tanks = sut.schedules.selectedTanks.tanks.map(t => ({
            size: t.tank.size,
            startPressure: t.tank.startPressure,
            // air is stored as 20.9 % oxygen
            o2: Math.round(t.tank.gas.fO2 * 100),
            he: Math.round(t.tank.gas.fHe * 100)
        }));
        const expected = input.tanks.map((t: { size: number; startPressure: number; o2: number; he?: number }) => ({ he: 0, ...t }));
        expect(tanks).toEqual(expected);
        expect(sut.viewSwitch.isComplex).toBe(params.get('ao') === '1,0');
        // nothing rounded or lost
        expect(sut.urlSerialization.toUrl()).toBe(query);
    });
});
