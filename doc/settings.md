# Application settings

## Units

> We strongly encourage to use metric system, which is easy to use.

In case you prefer to use Imperial units the app will switch to that system and all values will use feet, cubic feet, feet above sea water and psi. The default value is metric system. Keep mind that the app primary uses metric system and different values than expected may be caused by rounding.
See also [this video](https://youtu.be/gYa1bvFO0uk)

## Limits

Here you can find default options used when you open the application and plan new dive. Changing the values apply them immediately to the current plan.

* `SAC`: Provide your own observed average consumption from previous dives. If you don't know use [RMV/SAC calculator](./sac.md) to get this value. Defaults to 20 liters/minute. See rock bottom calculation to see how this value is used for emergency ascent.
* `Maximum ppO2`: Used for bottom time of the profile. Most recreational agencies recommend 1.4, but even lower value should be considered.
* `Maximum deco ppO2`: Used only in case of calculated ascent or in case of rock bottom calculation to choose the best decompression mix. For decompression 1.6 is common recommended value.

> In both cases the ppO2 value should never be higher than 1.6 for recreational divers.


## Ignored issues

Every switch is associated with one type of issue. Here you can disable issues which may disturb you and you are not interested to see them in dive results.

## Certifications

Here you define the limits of your diving certification. Each calculated dive is checked against them and dive results show a warning, when the plan exceeds any of them. See [Dive info](./diveinfo.md#certification-limits) for the warnings.

* `Certification`: Type any part of the certification name to search (case insensitive, all typed words have to match, e.g. `tec 40`), the list shows only the matching certifications. Select your certification from the list (PADI, SSI, SDI/TDI, GUE, NAUI, BSAC, CMAS, IANTD, RAID and UTD) and press `Use certification` to fill its limits into the fields below. This only fills the fields, you can still adjust them. The first option `No limit` (default) clears all fields, so nothing is checked.
* `Max. depth`: Maximum depth of the dive. Empty field means not checked.
* `Max. deco time` [minutes]: Maximum duration of the ascent of a decompression dive. Empty field means not checked, `0` means no decompression stops are allowed.
* `Gas limit`: Which breathing gases you can use:
  * `No limit`: Gases are not checked.
  * `Air only`: Only air (21 % oxygen) without helium.
  * `Nitrox up to 40 %`: Air and nitrox with 21-40 % oxygen, no helium.
  * `Nitrox up to 100 %`: Any oxygen content, no helium.
  * `Normoxic trimix`: Any nitrox and trimix with at least 18 % oxygen.
  * `Hypoxic trimix`: Any gas.
* `Rebreather dives allowed`: When switched off, only open circuit dives are allowed. Any rebreather (pSCR, mCCR or eCCR) counts as rebreather dive.
* `Hide features beyond my certifications`: Enabled by default. The dive plan then hides the helium inputs, lists only standard gases allowed by the gas limit and hides the circuit type dropdown, when rebreather dives aren't allowed. Values already in use (e.g. a tank with helium or a rebreather dive) always stay visible. Calculators are never affected.

> Values come from published agency material and may be out of date. Your instructor's and agency's standards always win. Limits that could not be verified are not checked.

All changes in this card apply only after you press the `Use` button, which also stores them and recalculates all dives.


## Action buttons

* `Use`: Used to save current settings to be able to use them in later planning. This stores the content of dive planning including settings to your browser cookies in your local computer.
* `Reset to default`: Used to reset all settings to default values on the screen. This does not apply the settings yet. To apply them use `Use` button.
