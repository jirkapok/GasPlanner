# Dive info table

* `Total dive time` [minutes]: Total duration of the dive from the descent to the surfacing. For rebreather dives the value in brackets is the total duration of the bailout profile (see [Rebreather](./rebreather.md)).
* `Time to surface (TTS)` [minutes]: Total duration of ascent from critical point of dive in case of emergency. Problem solving duration minutes are added to ascent duration to be able respond to situation at depth as recommended during scuba trainings. For rebreather dives it is the bailout ascent breathed as open circuit (see [Rebreather](./rebreather.md)).
* `Average depth` [meters]: Average depth of whole profile at end of the dive.
* `Rock bottom at` [minutes]: The moment at which the emergency ascent is calculated used to calculate the rock bottom. It is the last moment at highest depth.
* `No decompression time` [minutes]: The longest time diver can stay at required depth where direct ascent to the surface is considered to be safe. There may be small deco, which disappears during the ascent.
* `Maximum bottom time` [minutes]: The longest time diver can stay at required depth considering provided gases. Even, it may lead to decompression dive.
* `Highest gas density` [gram/liter]: The highest breathed gas density in the lungs during the dive. It depends on the gas and depth at the moment. 
* `Surface gradient` [percent]: Gradient factor at moment user surfaces. This can be used to identify risks when planning emergency profiles or identify relative state of the tissues after the dive. 
* `Off gasing start` [minutes/depth]: The moment during the dive, at which the 5th theoretical tissue starts to off gas. This is guessed moment, where decompression starts.

> **Emergency ascent may differ from calculated ascent**, because it is calculated at different time during the dive.

## Oxygen toxicity

There are usually two types of oxygen toxicity considered:

* Central Nervous System toxicity (CNS): manifests as symptoms such as visual changes (especially tunnel vision), ringing in the ears (tinnitus), nausea, twitching (especially of the face), behavioral changes (irritability, anxiety, confusion), and dizziness. This unit is measured in percents from exposure time limits.
* Pulmonary oxygen toxicity (OTU): Pulmonary toxicity symptoms result from an inflammation that starts in the airways leading to the lungs and then spreads into the lungs (tracheobronchial tree). The symptoms appear in the upper chest region (substernal and carinal regions). This begins as a mild tickle on inhalation and progresses to frequent coughing. If breathing increased partial pressures of oxygen continues, patients experience a mild burning on inhalation along with uncontrollable coughing and occasional shortness of breath (dyspnea).

See also [Oxygen toxicity at wiki](https://en.wikipedia.org/wiki/Oxygen_toxicity#Underwater). For both units there is a NOAA recommendation which our application follows by default. If any of these units reaches 80 % of its limit a warning is shown.

For CNS you can switch the limits in [Dive options](./plan_options.md#gases) (`CNS limits`) to the revised limits published by Hoyt et al. 2025 in [Diving and Hyperbaric Medicine 55:228](https://pmc.ncbi.nlm.nih.gov/articles/PMC12500339/). The revised guideline covers only ppO2 1.3 bar (240 minutes working + 240 minutes resting, NOAA allows 180 minutes single exposure and 210 minutes per 24 hours). We apply it conservatively: up to ppO2 1.3 bar both the single exposure and the daily (24 hours) limit is the longer of the NOAA limit and 240 minutes. Above 1.3 bar NOAA limits are used unchanged, so there is a step down of the limit just above 1.3 bar. The 80 % warning level and the 90 minutes CNS surface half time stay the same.

## Certification limits

If you define your certification limits in [Settings](./settings.md#certifications), each calculated plan is checked against them and a warning is shown in the dive issues, when the plan exceeds them. The limits are only advisory: the plan is always calculated and never changed. The warning is shown only for a successfully calculated dive.

* `Max. depth`: The deepest point of the plan.
* Decompression: A dive is a decompression dive, when it requires a mandatory stop during the ascent. With max. deco time `0` such dive isn't allowed.
* `Max. deco time`: The duration of the whole ascent of a decompression dive, all mandatory stops including the ascent segments between them, but without the optional safety stop. It is 0 for a no decompression dive.
* `Gas limit`: Every gas used in the plan (bottom and decompression gases) has to be allowed by the gas limit.
* `Rebreather dives allowed`: Any rebreather dive (pSCR, mCCR or eCCR) is reported, when rebreather dives aren't allowed.
* Each exceeded limit is listed on its own line of the warning.
