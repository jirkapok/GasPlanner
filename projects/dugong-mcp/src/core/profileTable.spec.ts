import { Segment, StandardGases } from 'scuba-physics';
import { profileTable } from './profileTable';

describe('Profile table', () => {
    const { air, ean50 } = StandardGases;
    const profile = [
        new Segment(0, 30, air, 90),
        new Segment(30, 30, air, 630),
        new Segment(30, 21, air, 54),
        new Segment(21, 21, ean50, 120),
        new Segment(21, 0, ean50, 140)
    ];

    it('has the columns and rows of the application way points table', () => {
        expect(profileTable(profile)).toBe([
            '|   | Depth [m] | Duration [min] | Run [min] | Gas |',
            '| --- | --- | --- | --- | --- |',
            '| ↓ | 30 | 1:30 | 1:30 | Air |',
            '| → | 30 | 10:30 | 12:00 | Air |',
            '| ↑ | 21 | 0:54 | 12:54 | Air |',
            '| ⇄ | 21 | 2:00 | 14:54 | EAN50 |',
            '| ↑ | 0 | 2:20 | 17:14 | EAN50 |'
        ].join('\n'));
    });

    it('shows hours of long dives the way the application does', () => {
        const long = [new Segment(0, 10.6, air, 60), new Segment(10.6, 10.6, air, 3600)];

        const rows = profileTable(long).split('\n').slice(2);

        expect(rows).toEqual(['| ↓ | 11 | 01:00 | 01:00 | Air |', '| → | 11 | 1:00:00 | 1:01:00 | Air |']);
    });

    it('is empty without profile', () => {
        expect(profileTable([])).toBe('');
    });
});
