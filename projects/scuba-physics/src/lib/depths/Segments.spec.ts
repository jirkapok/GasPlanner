import { Segment, Segments, SegmentsValidator } from './Segments';
import { Gases } from '../gases/Gases';
import { StandardGases } from '../gases/StandardGases';
import { Tank } from '../consumption/Tanks';

describe('Segments', () => {

    describe('Segments validator', () => {
        const gases = new Gases();
        gases.add(StandardGases.air);

        it('At least one segment is required', () => {
            const source = new Segments();
            const  events = SegmentsValidator.validate(source, gases);
            expect(events.length).toBe(1);
        });

        it('No messages for valid segments.', () => {
            const source = new Segments();
            source.add(30, StandardGases.air, 5);
            // consider validation, that all segments are subsequent
            source.addFlat(StandardGases.air, 5);

            const  events = SegmentsValidator.validate(source, gases);
            expect(events.length).toBe(0);
        });

        it('Segment contains unregistered gas', () => {
            const source = new Segments();
            source.add(30, StandardGases.air, 5);
            const noGases = new Gases();
            const messages = SegmentsValidator.validate(source, noGases);
            expect(messages.length).toBe(1);
        });
    });

    describe('Merge flat', () => {
        let filledSegments: Segments;

        beforeEach(() => {
            filledSegments = new Segments();
            // use copy to enforce content comparison
            filledSegments.add(20, StandardGases.air.copy(), 15);
            filledSegments.addFlat(StandardGases.air.copy(), 15);
            filledSegments.addFlat(StandardGases.air.copy(), 35);
            filledSegments.add(5, StandardGases.air.copy(), 35);
            filledSegments.addFlat(StandardGases.air.copy(), 3);
            filledSegments.addFlat(StandardGases.air.copy(), 3);
        });


        it('are merged', () => {
            const merged = filledSegments.mergeFlat();
            expect(merged.length).toBe(4);
        });

        it('Empty segments return empty array', () => {
            const emptySegments = new Segments();
            const merged = emptySegments.mergeFlat();
            expect(merged.length).toBe(0);
        });

        it('Merge only segments after starting index', () => {
            const merged = filledSegments.mergeFlat(2);
            expect(merged.length).toBe(5);
        });

        it('Nothing is merged in case negative number of items to skip', () => {
            const merged = filledSegments.mergeFlat(-2);
            expect(merged.length).toBe(6);
        });
    });

    describe('Segments merge', () => {
        it('Adds time from other segment', () => {
            const segment = new Segment(20, 20, StandardGases.air, 15);
            const segment2 = new Segment(20, 20, StandardGases.air, 35);
            segment.mergeFrom(segment2);
            expect(segment.duration).toBe(50);
        });

        describe('Speed equals', () => {
            it('flat segments', () => {
                const segment = new Segment(20, 20, StandardGases.air, 15);
                const segment2 = new Segment(20, 20, StandardGases.air, 35);
                const equals = segment.contentEquals(segment2);
                expect(equals).toBe(true);
            });

            it('ascent segments', () => {
                const segment = new Segment(20, 10, StandardGases.air, 15);
                const segment2 = new Segment(10, 0, StandardGases.air, 15);
                const equals = segment.contentEquals(segment2);
                expect(equals).toBe(true);
            });

            it('descent segments', () => {
                const segment = new Segment(20, 30, StandardGases.air, 15);
                const segment2 = new Segment(30, 40, StandardGases.air, 15);
                const equals = segment.contentEquals(segment2);
                expect(equals).toBe(true);
            });
        });

        describe('Speed doesn\'t equal', () => {
            it('different ascent segments', () => {
                const segment = new Segment(10, 20, StandardGases.air, 15);
                const segment2 = new Segment(10, 20, StandardGases.air, 35);
                const equals = segment.contentEquals(segment2);
                expect(equals).toBe(false);
            });

            it('different descent segments', () => {
                const segment = new Segment(20, 10, StandardGases.air, 15);
                const segment2 = new Segment(20, 10, StandardGases.air, 35);
                const equals = segment.contentEquals(segment2);
                expect(equals).toBe(false);
            });

            it('different gas', () => {
                const segment = new Segment(20, 10, StandardGases.air, 15);
                const segment2 = new Segment(20, 10, StandardGases.ean50, 35);
                const equals = segment.contentEquals(segment2);
                expect(equals).toBe(false);
            });
        });
    });

    describe('Items manipulation', () => {
        it('Items returns always new collection', () => {
            const segments = new Segments();
            segments.add(20, StandardGases.air, 2);
            segments.addFlat(StandardGases.air, 18);
            expect(segments.items).not.toBe(segments.items);
        });

        it('Length returns managed collection items count', () => {
            const segments = new Segments();
            segments.add(20, StandardGases.air, 2);
            segments.addFlat(StandardGases.air, 18);
            expect(segments.items.length).toBe(segments.length);
        });

        it('Remove items removes its item from managed collection', () => {
            const segments = new Segments();
            segments.add(20, StandardGases.air, 2);
            const middle = segments.addFlat(StandardGases.air, 18);
            segments.add(0, StandardGases.air, 10);
            segments.remove(middle);

            expect(segments.items.length).toBe(2);
        });
    });

    describe('cutDown', () => {
        it('Empty makes no change', () => {
            const segments = new Segments();
            segments.cutDown(1);
            expect(segments.length).toBe(0);
        });

        it('Remove more than in the array clears all', () => {
            const segments = new Segments();
            segments.add(20, StandardGases.air, 2);
            segments.addFlat(StandardGases.air, 18);
            segments.cutDown(5);
            expect(segments.length).toBe(0);
        });

        it('Remove one removes only last', () => {
            const segments = new Segments();
            segments.add(20, StandardGases.air, 2);
            segments.addFlat(StandardGases.air, 18);
            segments.cutDown(1);
            expect(segments.length).toBe(1);
        });

        it('Remove multiple removes them from end', () => {
            const segments = new Segments();
            segments.add(20, StandardGases.air, 2);
            segments.addFlat(StandardGases.air, 18);
            segments.addFlat(StandardGases.air, 18);
            segments.cutDown(2);
            expect(segments.length).toBe(1);
        });
    });

    describe('Fix start depths', () => {
        let segments: Segments;
        let first: Segment;
        let middle: Segment;

        beforeEach(() => {
            segments = new Segments();
            first = segments.add(20, StandardGases.air, 2);
            middle = segments.add(30, StandardGases.air, 20);
            segments.add(0, StandardGases.air, 10);
        });

        it('Is called for remove', () => {
            segments.remove(middle);

            expect(segments.last().startDepth).toBe(20);
        });

        it('Fixes element in middle', () => {
            middle.endDepth = 10;
            segments.fixStartDepths();

            expect(segments.last().startDepth).toBe(10);
        });

        it('Sets first element start depth to 0m', () => {
            first.startDepth = 30;
            segments.fixStartDepths();

            expect(first.startDepth).toBe(0);

        });

        it('Fixes max. depth', () => {
            middle.endDepth = 40;
            segments.fixStartDepths();

            expect(segments.maxDepth).toBe(40);
        });
    });

    describe('Part until runtime', () => {
        const createSegments = (): Segments => {
            const segments = new Segments();
            segments.add(30, StandardGases.air, 120);
            segments.addFlat(StandardGases.air, 600);
            segments.add(20, StandardGases.air, 60);
            return segments;
        };

        it('No elements = empty part', () => {
            expect(new Segments().partUntil(100).length).toBe(0); // no segments
        });

        it('Zero runtime = empty result', () => {
            expect(createSegments().partUntil(0).length).toBe(0);
        });

        it('Runtime at segment end returns whole segments', () => {
            const part = createSegments().partUntil(720);
            expect(part.length).toBe(2);
            expect(Segments.duration(part)).toBe(720);
            expect(part[1].endDepth).toBe(30);
        });

        it('Runtime inside segment splits it', () => {
            const part = createSegments().partUntil(750);
            expect(part.length).toBe(3);
            expect(part[2].duration).toBe(30);
            expect(part[2].startDepth).toBe(30);
            expect(part[2].endDepth).toBeCloseTo(25, 6);
        });

        it('Runtime beyond duration returns copy of all', () => {
            const segments = createSegments();
            const part = segments.partUntil(10000);
            expect(part.length).toBe(3);
            expect(part[2]).not.toBe(segments.items[2]);
        });

        it('Keeps assigned tank', () => {
            const segments = new Segments();
            const tank = new Tank(15, 200, 21);
            segments.add(30, tank, 120);
            const part = segments.partUntil(60);
            expect(part[0].tank).toBe(tank);
        });
    });

    describe('Part after runtime', () => {
        const createSegments = (): Segments => {
            const segments = new Segments();
            segments.add(30, StandardGases.air, 120);
            segments.addFlat(StandardGases.air, 600);
            segments.add(20, StandardGases.air, 60);
            return segments;
        };

        it('No elements = empty part', () => {
            expect(new Segments().partAfter(100).length).toBe(0);
        });

        it('Zero runtime returns copy of all', () => {
            const segments = createSegments();
            const part = segments.partAfter(0);
            expect(part.length).toBe(3);
            expect(part[0]).not.toBe(segments.items[0]);
        });

        it('Runtime at segment end returns following whole segments', () => {
            const part = createSegments().partAfter(720);
            expect(part.length).toBe(1);
            expect(part[0].startDepth).toBe(30);
            expect(part[0].duration).toBe(60);
        });

        it('Runtime inside segment returns its rest', () => {
            const part = createSegments().partAfter(750);
            expect(part.length).toBe(1);
            expect(part[0].duration).toBe(30);
            expect(part[0].startDepth).toBeCloseTo(25, 6);
            expect(part[0].endDepth).toBe(20);
        });

        it('Keeps zero duration segment at the runtime', () => {
            const segments = createSegments();
            segments.addFlat(StandardGases.air, 0);
            const part = segments.partAfter(780);
            expect(part.length).toBe(1);
            expect(part[0].duration).toBe(0);
        });

        it('Runtime beyond duration = empty result', () => {
            expect(createSegments().partAfter(10000).length).toBe(0);
        });

        it('Keeps assigned tank', () => {
            const segments = new Segments();
            const tank = new Tank(15, 200, 21);
            segments.add(30, tank, 120);
            const part = segments.partAfter(60);
            expect(part[0].tank).toBe(tank);
        });
    });

    describe('Deepest part', () => {
        it('No elements = empty result', () => {
            const segments = new Segments();
            const deepestPart = segments.deepestPart();
            expect(deepestPart.length).toBe(0);
        });

        it('Last segment is deepest', () => {
            const segments = new Segments();
            segments.add(20, StandardGases.air, 1);
            segments.add(40, StandardGases.air, 1);
            const deepestPart = segments.deepestPart();
            expect(deepestPart.length).toBe(2);
        });

        it('First segment is deepest', () => {
            const segments = new Segments();
            segments.add(40, StandardGases.air, 1);
            segments.add(20, StandardGases.air, 1);
            const deepestPart = segments.deepestPart();
            expect(deepestPart.length).toBe(1);
        });

        it('Flat after deepest', () => {
            const segments = new Segments();
            segments.add(40, StandardGases.air, 1);
            segments.addFlat(StandardGases.air, 1);
            segments.addFlat(StandardGases.air, 1);
            segments.addFlat(StandardGases.air, 1);
            segments.add(20, StandardGases.air, 1);
            const deepestPart = segments.deepestPart();
            expect(deepestPart.length).toBe(4);
        });

        it('First deepest segments in Multi level', () => {
            const segments = new Segments();
            segments.add(20, StandardGases.air, 1);
            segments.add(40, StandardGases.air, 1);
            segments.add(20, StandardGases.air, 1);
            segments.add(40, StandardGases.air, 1);
            segments.add(20, StandardGases.air, 1);
            const deepestPart = segments.deepestPart();
            expect(deepestPart.length).toBe(4);
        });
    });

    describe('Start ascent', () => {
        const irrelevantGas = StandardGases.air;

        it('No elements = no time', () => {
            const segments = new Segments();
            expect(segments.startAscentTime).toBe(0);
        });

        it('Simple dive = last segment', () => {
            const segments = new Segments();
            segments.add(10, irrelevantGas, 30);
            segments.addFlat(irrelevantGas, 40);
            expect(segments.startAscentTime).toBe(70);
        });

        it('Multilevel dive = deepest segment', () => {
            const segments = new Segments();
            segments.add(20, irrelevantGas, 10);
            segments.addFlat(irrelevantGas, 40);
            segments.add(5, irrelevantGas, 50);
            segments.addFlat(irrelevantGas, 60);
            segments.add(10, irrelevantGas, 70);
            segments.addFlat(irrelevantGas, 80);
            expect(segments.startAscentTime).toBe(50);
        });

        it('Plan up to surface = deepest segment', () => {
            const segments = new Segments();
            segments.add(20, irrelevantGas, 10);
            segments.addFlat(irrelevantGas, 50);
            segments.add(5, irrelevantGas, 20);
            segments.addFlat(irrelevantGas, 30);
            segments.add(0, irrelevantGas, 40);
            expect(segments.startAscentTime).toBe(60);
        });
    });

    describe('Segment is flat', () => {
        it('Staying at the same depth is flat', () => {
            expect(new Segment(10, 10, StandardGases.air, 60).isFlat).toBe(true);
        });

        it('Descent is not flat', () => {
            expect(new Segment(0, 10, StandardGases.air, 60).isFlat).toBe(false);
        });

        it('Ascent is not flat', () => {
            expect(new Segment(10, 6, StandardGases.air, 60).isFlat).toBe(false);
        });

        it('Zero duration at the same depth is flat', () => {
            expect(new Segment(10, 10, StandardGases.air, 0).isFlat).toBe(true);
        });
    });

    describe('Depth at', () => {
        const profile = [
            new Segment(5, 10, StandardGases.air, 20), // 5 m to distinguish from default 0 m
            new Segment(10, 20, StandardGases.air, 20),
            new Segment(20, 30, StandardGases.air, 20)
        ];

        it('No elements returns 0 m', () => {
            const depth = Segments.depthAt([], 0);
            expect(depth).toEqual(0);
        });

        it('0 s runtime returns start depth', () => {
            const depth = Segments.depthAt(profile, 0);
            expect(depth).toEqual(5);
        });

        it('Runtime from an element returns depth 15 meters', () => {
            const depth = Segments.depthAt(profile, 30);
            expect(depth).toEqual(15);
        });

        it('End runtime returns end depth', () => {
            const depth = Segments.depthAt(profile, 60);
            expect(depth).toEqual(30);
        });

        it('Runtime outside of the depths returns 0 m', () => {
            const depth = Segments.depthAt(profile, 70);
            expect(depth).toEqual(0);
        });
    });

    describe('Extend deepest', () => {
        const air = StandardGases.air;

        // 0-30 m descent in 100 s, 30 m flat 620 s
        const createSimple = (): Segments => {
            const segments = new Segments();
            segments.add(30, air, 100);
            segments.addFlat(air, 620);
            return segments;
        };

        it('Empty segments are not changed', () => {
            const segments = new Segments();
            segments.extendDeepest(5, 300);
            expect(segments.length).toBe(0);
        });

        describe('Simple plan', () => {
            let segments: Segments;

            beforeEach(() => {
                segments = createSimple();
            });

            it('Adds duration to flat deepest segment only', () => {
                segments.extendDeepest(0, 300);
                const items = segments.items;
                expect(items[0].duration).toBe(100);
                expect(items[1].duration).toBe(920);
                expect(segments.maxDepth).toBe(30);
            });

            it('Adds depth to flat deepest segment and its descent', () => {
                segments.extendDeepest(5, 0);
                const items = segments.items;
                expect(items[0].endDepth).toBe(35);
                expect(items[1].startDepth).toBe(35);
                expect(items[1].endDepth).toBe(35);
                expect(segments.maxDepth).toBe(35);
            });

            it('Keeps descent speed', () => {
                segments.extendDeepest(5, 0);
                const items = segments.items;
                expect(items[0].duration).toBe(117); // 116.67 s rounded up
                expect(items[1].duration).toBe(620);
            });

            it('Adds both depth and duration', () => {
                segments.extendDeepest(5, 300);
                const items = segments.items;
                expect(segments.maxDepth).toBe(35);
                expect(items[1].endDepth).toBe(35);
                expect(items[1].duration).toBe(920);
            });
        });

        describe('Multilevel plan', () => {
            let items: Segment[];
            let segments: Segments;

            beforeEach(() => {
                segments = new Segments();
                segments.add(20, air, 60);
                segments.addFlat(air, 300);
                segments.add(40, air, 60);
                segments.addFlat(air, 600);
                segments.add(10, air, 180);
                segments.addFlat(air, 600);
                segments.extendDeepest(5, 300);
                items = segments.items;
            });

            it('Extends the deepest flat segment', () => {
                expect(items[3].startDepth).toBe(45);
                expect(items[3].endDepth).toBe(45);
                expect(items[3].duration).toBe(900);
            });

            it('Deepens the segment leading to the deepest', () => {
                expect(items[2].startDepth).toBe(20);
                expect(items[2].endDepth).toBe(45);
                expect(items[2].duration).toBe(75);
            });

            it('Following segment starts at new depth', () => {
                expect(items[4].startDepth).toBe(45);
                expect(items[4].endDepth).toBe(10);
            });

            it('Does not change other levels', () => {
                expect(items[0].endDepth).toBe(20);
                expect(items[1].duration).toBe(300);
                expect(items[5].endDepth).toBe(10);
                expect(items[5].duration).toBe(600);
            });
        });

        it('Deepens not flat deepest segment keeping its speed', () => {
            const segments = new Segments();
            segments.add(30, air, 120);
            segments.add(10, air, 120);
            segments.extendDeepest(6, 60);
            const items = segments.items;
            expect(items[0].endDepth).toBe(36);
            expect(items[0].duration).toBe(216); // (120 + 60) * 36 / 30
            expect(items[1].startDepth).toBe(36);
            expect(segments.maxDepth).toBe(36);
        });
    });
});
