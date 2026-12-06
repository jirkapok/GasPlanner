import { test, expect } from './fixtures';
import { Page } from '@playwright/test';

/** Plan from other planner with one dive, the ascent is replaced by Dugong */
const onePlan = `<?xml version="1.0" encoding="UTF-8"?>
<uddf xmlns="http://www.streit.cc/uddf/3.2/" version="3.2.0">
<generator><name>Some planner</name><type>logbook</type><version>1</version></generator>
<gasdefinitions><mix id="ean32"><name>EAN32</name><o2>0.32</o2><he>0</he></mix></gasdefinitions>
<profiledata><repetitiongroup id="rg"><dive id="p1">
  <tankdata id="t1"><link ref="ean32"/><tankvolume>0.012</tankvolume><tankpressurebegin>20000000</tankpressurebegin></tankdata>
  <samples>
    <waypoint><depth>0</depth><divetime>0</divetime><switchmix ref="ean32"/></waypoint>
    <waypoint><depth>25</depth><divetime>90</divetime></waypoint>
    <waypoint><depth>25</depth><divetime>1290</divetime></waypoint>
    <waypoint><depth>0</depth><divetime>1440</divetime></waypoint>
  </samples>
</dive></repetitiongroup></profiledata>
</uddf>`;

class UddfImportPage {
    constructor(private page: Page) {}

    public async importFile(content: string): Promise<void> {
        await this.page.locator('#dive').click();
        const chooser = this.page.waitForEvent('filechooser');
        await this.page.locator('#menuImportUddf').click();
        const fileChooser = await chooser;
        await fileChooser.setFiles({ name: 'plan.uddf', mimeType: 'application/xml', buffer: Buffer.from(content) });
    }

    public dives(): ReturnType<Page['locator']> {
        return this.page.locator('mdb-tabs .btn-close');
    }

    public report(): ReturnType<Page['locator']> {
        return this.page.locator('#uddfImportToast');
    }
}

test.describe('UDDF import', () => {
    test('imports plan as new dive and compares it with the current dive', async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('#duration')).toBeVisible();
        const importPage = new UddfImportPage(page);

        await importPage.importFile(onePlan);

        await expect(importPage.report()).toBeVisible();
        await expect(importPage.dives()).toHaveCount(2);

        await page.goto('/diff');
        await expect(page.locator('#diveplotdiff')).toBeVisible();
        await expect(page.locator('#waypointsDiffTable')).toBeVisible();
    });
});
