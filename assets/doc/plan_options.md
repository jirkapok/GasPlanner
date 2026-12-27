# Dive options

For faster customization or to be able reset options to default values, you can use two buttons.

* `Recreational`: Options taught in basic open water courses for most training agencies. This will switch, e.g., safety stop to 5 meters (15 ft) and ascent speeds to 9 meters/minute (30 ft/min).
* `Recommended`: We strongly encourage you to use these values instead of recreational values because we think they are safer and they are the default values for this application. This sets, e.g., slower ascent closer to the surface.

> To be able to see and edit all mentioned dive options you need to switch to Extended (Trimix) view.

## Gases

* `Maximum narcotic depth` [m]: Limits at which depth gas mixture is considered to be narcotic. Exceeding this depth means the risk of narcosis significantly increases. Default value is 30 meters (100 ft). Increasing this value allows you to use nitrox mixes at higher depths, which is not recommended.
* `Is oxygen narcotic`: If enabled (default), counts oxygen as narcotic gas; otherwise only nitrogen is considered to be narcotic. Most agencies count both oxygen and nitrogen as narcotic gases. Disabling this option allows you to use gases deeper, but is less safe.

* `CNS limits`: Source of the oxygen exposure time limits used to calculate CNS toxicity and daily CNS (see [Oxygen toxicity](./diveinfo.md#oxygen-toxicity)).
  * `NOAA` (default): NOAA Diving Manual single exposure and 24 hour limits, e.g. 180 minutes single exposure and 210 minutes per 24 hours at ppO2 1.3 bar.
  * `Revised 2025 (Hoyt et al.)`: Relaxed limits published by Hoyt et al. 2025 in [Diving and Hyperbaric Medicine 55:228](https://pmc.ncbi.nlm.nih.gov/articles/PMC12500339/) (summary at [The Theoretical Diver](https://thetheoreticaldiver.org/wordpress/index.php/2025/10/08/cns-o2-limit-updates/)). The revised guideline covers only ppO2 1.3 bar: 240 minutes working followed by 240 minutes resting. We use a conservative interpretation: up to ppO2 1.3 bar both the single exposure and the 24 hour limit is the longer of the NOAA limit and 240 minutes. Above 1.3 bar the NOAA limits apply unchanged. This means the limit steps down just above 1.3 bar (e.g. at 1.31 bar the NOAA limit is used again). Exposures at ppO2 0.5 bar or less are still not counted, the 80 % warning level and the 90 minutes CNS surface half time are unchanged.

* `Reserve strategy`: Rule used to calculate the reserve of each tank (and of each gas in consumption grouped by gas) of this dive. The reserve is never lower than the minimum primary or stage tank reserve from [Settings](./settings.md).
  * `All usable` (default): Reserve is the [rock bottom](./consumed.md), the gas needed for emergency ascent. All gas above it is available for the dive.
  * `Half usable`: Reserve is the rock bottom, because the planned profile already contains the way back. Additionally the turn pressure (single tank only) and turn time (plan with two segments, where the second does not end at the surface) are shown in dive results.
  * `Thirds usable`: Reserve is the rock bottom plus one third of the gas above it, e.g. for cave or overhead diving. Turn pressure and turn time are shown as for `Half usable`.

> How this switches affect gas, see also [Gas properties](./gas_properties.md).

## Diver

Here you can set respiratory minute volume (RMV) and maximum acceptable partial pressure of oxygen (ppO2).

* `RMV [l/min]`: Default value is 20 l/min. This is the amount of gas you consume during the normal part of the dive by one diver. For deco tanks this value is also used during normal ascent.
* `Stress RMV [l/min]`: Default value is 30 l/min. This is the amount of gas you consume during the `emergency ascent part` of the dive. First tank or all other tanks with the same gas mix are used for bottom part as stress consumption for two divers. Deco tanks consumption is accounted only for one diver.
* `Maximum ppO2 [bar]`: Default value is 1.4 bar. This is the maximum acceptable partial pressure of oxygen during the normal part of the dive for all tanks. This value is used to calculate maximum depth and generates a warning if exceeded.
* `Maximum ppO2 for deco [bar]`: Default value is 1.6 bar. This is the maximum acceptable partial pressure of oxygen during the decompression part of the dive for all tanks. This value is also used to identify the depth at which the user should switch to the next deco gas.

## Air breaks

Air breaks are used to reduce oxygen toxicity (CNS, OTU) after heavy use of oxygen enriched gas mixtures during decompression ascent.
They apply only from minimum 6 m depth stops. Breaks are not generated for deeper stops, even if the toxicity limit is already reached.
They aren't enabled by default. Default values are 5 minute break on bottom gas (or next breathable gas) after 20 minutes on oxygen as recommended by UTD. GUE recommends a 6 minute break after 16 minutes on oxygen.

* `Maximum Oxygen stop duration [minutes]`: Maximum time on oxygen during the stop. Default value is 20 minutes. If stop is shorter than this value, no break is generated.
* `Back gas duration [minutes]`: Duration of the break on back gas or next breathable gas. Default value is 5 minutes.
