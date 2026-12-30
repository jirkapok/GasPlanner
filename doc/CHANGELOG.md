# [0.35.0](https://github.com/jirkapok/GasPlanner/compare/v0.34.0...v0.35.0) (2026-12-30)


### Bug Fixes

* [#141](https://github.com/jirkapok/GasPlanner/issues/141) AI knows how to read the reserve of a rebreather ([d42d522](https://github.com/jirkapok/GasPlanner/commit/d42d52270eaee13237dd378b4ccd8651fca84e26))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) AI knows, that reserve strategies come without turn pressure ([3597303](https://github.com/jirkapok/GasPlanner/commit/359730351289c97f3c474ae2c006d1a8c91dd6c2))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) bailout profile loses the bottom segment for some dive durations ([f3fcbc2](https://github.com/jirkapok/GasPlanner/commit/f3fcbc202ae911bece493a6cf3998e3a8bd23f67))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) chart ceiling keeps its shape on long dives and AI doesn't claim an unseen chart ([45ffe30](https://github.com/jirkapok/GasPlanner/commit/45ffe3001bc1e1a4e71678df99e6be45c6e66c62))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) emergency ascent stays at the bottom, when the gas is switched at the maximum depth ([52e409d](https://github.com/jirkapok/GasPlanner/commit/52e409d8e896ab950cb5be012d2cf505aae50799))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive warns about deco gas used too deep with stops far apart ([d3112bd](https://github.com/jirkapok/GasPlanner/commit/d3112bd4786f483ad339bdb0d4934e97b6fbb6d1))


### Features

* [#141](https://github.com/jirkapok/GasPlanner/issues/141) all dive options in the plan_dive input ([1af3da9](https://github.com/jirkapok/GasPlanner/commit/1af3da94fc89c2beaba87e2b5250b3bacdbadac7))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) chart data in plan_dive result ([49fc1e3](https://github.com/jirkapok/GasPlanner/commit/49fc1e3af9a91dfd1b93793dc2da09b5b3f47d02))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) chart data in the result metadata, so the AI doesn't pay for them with tokens ([e83cda9](https://github.com/jirkapok/GasPlanner/commit/e83cda9d3a3b6ce0f55651d862300f9c05af6803))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) dive profile table in the plan_dive output ([bab1eca](https://github.com/jirkapok/GasPlanner/commit/bab1ecafc84d3b8d5c34d4e2f986b94cb74624f5))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) MCP Apps view of the dive profile chart ([6626719](https://github.com/jirkapok/GasPlanner/commit/6626719ff8c2c3d963b6ad3e2921ea1834418805))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive plans rebreather dives ([e74aa18](https://github.com/jirkapok/GasPlanner/commit/e74aa1809ef556fca40c0f9e8a3d5e7f82fa03c4))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive plans with all dive options ([9c05b62](https://github.com/jirkapok/GasPlanner/commit/9c05b62996db8afff5ed302b201e5a3033c96faa))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive rebreather profile tables, link and tank roles ([6d0e318](https://github.com/jirkapok/GasPlanner/commit/6d0e318fe52aaa1de81f2ad1d07b7593da38add1))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) profile chart data ([c4b68c8](https://github.com/jirkapok/GasPlanner/commit/c4b68c8f11db92687ae52d438b5606b91af510ba))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) profile chart SVG ([701f5a8](https://github.com/jirkapok/GasPlanner/commit/701f5a8e065c64a2cb129374c64e1af2e54246f3))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) project icon in the Claude plugin of the Skill ([adc427c](https://github.com/jirkapok/GasPlanner/commit/adc427c3435d39d95cb75d3610719f97a07a2de3))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) project icon in the MCP bundle ([4ae532a](https://github.com/jirkapok/GasPlanner/commit/4ae532a627d108c3d984d5fc2ffaf78ee96a5a16))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) rebreather input of plan_dive ([bfbea4a](https://github.com/jirkapok/GasPlanner/commit/bfbea4a952e3aff9f916bb46078d6740c3ebc9e0))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) Skill writes the dive profile chart ([3aea5e3](https://github.com/jirkapok/GasPlanner/commit/3aea5e350d874a2d5a5f153b29f741d47a89aa61))


### Performance Improvements

* [#141](https://github.com/jirkapok/GasPlanner/issues/141) planning tasks can skip the maximum bottom time search ([856af71](https://github.com/jirkapok/GasPlanner/commit/856af71dda906a71beb57cb827af475adfb5514b))

# [0.34.0](https://github.com/jirkapok/GasPlanner/compare/v0.33.1...v0.34.0) (2026-12-30)


### Bug Fixes

* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive link and deco stops on rounding leftovers and custom descent ([4a7b206](https://github.com/jirkapok/GasPlanner/commit/4a7b20604a1a8a3a5cf8bdf83dd23ed44f4bca8f))


### Features

* [#141](https://github.com/jirkapok/GasPlanner/issues/141) add missing travel between plan segments ([5fc6cf5](https://github.com/jirkapok/GasPlanner/commit/5fc6cf57e7b1fc78ae3b776f322e471b15b6336f))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive link to the application ([b0f3395](https://github.com/jirkapok/GasPlanner/commit/b0f33950a2b776e17154b5d7032f36d2381a08c9))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive multilevel dives ([0931e64](https://github.com/jirkapok/GasPlanner/commit/0931e6422cc5f48ac2b6515f4b3003ad5305ec65))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive QR code of the link ([6ef3ddd](https://github.com/jirkapok/GasPlanner/commit/6ef3ddd4eac6da09fb128a13fe01ef7a484c242f))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive segments input ([e093cfc](https://github.com/jirkapok/GasPlanner/commit/e093cfcdf3d8ae49e90f22a196d0d67eb7bc35d3))

## [0.33.1](https://github.com/jirkapok/GasPlanner/compare/v0.33.0...v0.33.1) (2026-12-29)


### Bug Fixes

* load dive with only one segment from shared link and preferences ([ace845d](https://github.com/jirkapok/GasPlanner/commit/ace845d61be9684bed8464ea913edf6cfd4fe9a4))

# [0.33.0](https://github.com/jirkapok/GasPlanner/compare/v0.32.1...v0.33.0) (2026-12-29)


### Bug Fixes

* [#141](https://github.com/jirkapok/GasPlanner/issues/141) charts don't fail when navigation removes them before lazy loaded plotly draws them ([ea3ed18](https://github.com/jirkapok/GasPlanner/commit/ea3ed18c76910f20ef7a7945c5a9d1f8221ea7df))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) dugong-mcp names the input in errors of the whole input ([2ccbe7a](https://github.com/jirkapok/GasPlanner/commit/2ccbe7a10d0bb2b83392156fbb5356b851dbb894))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) dugong-mcp rejects bottom time shorter than the descent ([49a756c](https://github.com/jirkapok/GasPlanner/commit/49a756c9590641213b66e3ecb30e20a1bf921176))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) dugong-mcp reports no decompression limit from 1000 min as the app ([abfc483](https://github.com/jirkapok/GasPlanner/commit/abfc4833c2c0a3ec421de478f242fa237a0721f4))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) shallow dives without no decompression limit ([ccc9750](https://github.com/jirkapok/GasPlanner/commit/ccc9750271c7807ab82539765e9905817292b3b3))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) skill command line reads input only for plan_dive and reports unreadable input ([6147d9b](https://github.com/jirkapok/GasPlanner/commit/6147d9b92b1d27f8ed978a6d39903fe0bd6731d4))


### Features

* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan single level dive in dugong-mcp core ([dc1759b](https://github.com/jirkapok/GasPlanner/commit/dc1759ba6d6aafccba607e2c25d0ff9986e9077f))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive input schema ([97d1cef](https://github.com/jirkapok/GasPlanner/commit/97d1cef5e4a3ad272d1c7772ecdc969bea74eeea))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive MCP tool ([06de6ea](https://github.com/jirkapok/GasPlanner/commit/06de6ea5107a220e9de2f0861884088f8e44571c))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) plan_dive Skill command ([2e1bf71](https://github.com/jirkapok/GasPlanner/commit/2e1bf71cda313b7aca344f75963e2bd5f6c95833))
* [#141](https://github.com/jirkapok/GasPlanner/issues/141) promote AI integration in the app ([23fb037](https://github.com/jirkapok/GasPlanner/commit/23fb0374bb19ffd277f5e259046492ec1cf66550))


### Reverts

* Revert "docs: [#141](https://github.com/jirkapok/GasPlanner/issues/141) verify deployment scripts locally with a dry run" ([0d68b6b](https://github.com/jirkapok/GasPlanner/commit/0d68b6bc5b9c10b428c3d97eac4561562f9d4060))

## [0.32.1](https://github.com/jirkapok/GasPlanner/compare/v0.32.0...v0.32.1) (2026-12-29)


### Bug Fixes

* bailout way point is highlighted only when the bailout line is visible ([cba9ddb](https://github.com/jirkapok/GasPlanner/commit/cba9ddb25493b848acd27b98ab4b01601d3f264d))
* dive menu no longer has export sub menu ([2d74553](https://github.com/jirkapok/GasPlanner/commit/2d74553031036e7398edc1778e6db7b27f0cd7db))
* mainmenu spec provides ExportService ([a3f918e](https://github.com/jirkapok/GasPlanner/commit/a3f918ea7765aa5069b076af92310c960e7b816f))

# [0.32.0](https://github.com/jirkapok/GasPlanner/compare/v0.31.0...v0.32.0) (2026-12-28)


### Features

* [#28](https://github.com/jirkapok/GasPlanner/issues/28) custom rock bottom time ([#151](https://github.com/jirkapok/GasPlanner/issues/151)) ([422fbe4](https://github.com/jirkapok/GasPlanner/commit/422fbe44319a2ff1d3aa8d272cfbcde326a3a66c))

# [0.31.0](https://github.com/jirkapok/GasPlanner/compare/v0.30.0...v0.31.0) (2026-12-27)


### Features

* [#67](https://github.com/jirkapok/GasPlanner/issues/67) configurable certification limits ([#149](https://github.com/jirkapok/GasPlanner/issues/149)) ([58c1996](https://github.com/jirkapok/GasPlanner/commit/58c19963f6aca49327ad526e7ff8690e9c499441))

# [0.30.0](https://github.com/jirkapok/GasPlanner/compare/v0.29.0...v0.30.0) (2026-12-27)


### Features

* [#25](https://github.com/jirkapok/GasPlanner/issues/25) restore half and thirds usable reserve strategies ([#148](https://github.com/jirkapok/GasPlanner/issues/148)) ([946fd21](https://github.com/jirkapok/GasPlanner/commit/946fd2101e77c61bd2884cffa1a45cd01a89b2a3))

# [0.29.0](https://github.com/jirkapok/GasPlanner/compare/v0.28.0...v0.29.0) (2026-12-26)


### Features

* [#115](https://github.com/jirkapok/GasPlanner/issues/115) enable or disable tanks in complex tanks view ([#147](https://github.com/jirkapok/GasPlanner/issues/147)) ([4a0d614](https://github.com/jirkapok/GasPlanner/commit/4a0d6146929f84d8f51ff80dfe5750f28439a13a))

# [0.28.0](https://github.com/jirkapok/GasPlanner/compare/v0.27.3...v0.28.0) (2026-12-26)


### Features

* [#93](https://github.com/jirkapok/GasPlanner/issues/93) add option for revised 2025 CNS limits ([#145](https://github.com/jirkapok/GasPlanner/issues/145)) ([f9448ee](https://github.com/jirkapok/GasPlanner/commit/f9448ee2a06287a39274c725c3eac05bad82faf4))

## [0.27.3](https://github.com/jirkapok/GasPlanner/compare/v0.27.2...v0.27.3) (2026-12-23)


### Bug Fixes

* [#27](https://github.com/jirkapok/GasPlanner/issues/27) improve PWA support for iPhone and iPad ([#146](https://github.com/jirkapok/GasPlanner/issues/146)) ([028bd4c](https://github.com/jirkapok/GasPlanner/commit/028bd4c13e478339c239b134f2693bb8b490ca00))

## [0.27.2](https://github.com/jirkapok/GasPlanner/compare/v0.27.1...v0.27.2) (2026-12-22)


### Bug Fixes

* lazy loaded plotly functions missing in the E2E dev server ([6a465e7](https://github.com/jirkapok/GasPlanner/commit/6a465e7779f5dd8d78f7f2a13de1f4cbbba42faf))


### Performance Improvements

* lazy load pdfmake with its fonts on first PDF export ([68e8e85](https://github.com/jirkapok/GasPlanner/commit/68e8e852844e2feb441888420b37fe2869a9d171))
* lazy load plotly ([0abefcf](https://github.com/jirkapok/GasPlanner/commit/0abefcf15150c83b5fef3c82a5e5372a4af705f9))

## [0.27.1](https://github.com/jirkapok/GasPlanner/compare/v0.27.0...v0.27.1) (2026-12-22)


### Bug Fixes

* [#33](https://github.com/jirkapok/GasPlanner/issues/33) add missing localizations ([ab6548b](https://github.com/jirkapok/GasPlanner/commit/ab6548be3f05dabb871aaf6bd70ded0f968ca692))

# [0.27.0](https://github.com/jirkapok/GasPlanner/compare/v0.26.2...v0.27.0) (2026-12-22)


### Features

* [#33](https://github.com/jirkapok/GasPlanner/issues/33) Export dive ([#153](https://github.com/jirkapok/GasPlanner/issues/153)) ([e544e79](https://github.com/jirkapok/GasPlanner/commit/e544e79060e812466da88a8528a4c328b1b8b27d))

## [0.26.2](https://github.com/jirkapok/GasPlanner/compare/v0.26.1...v0.26.2) (2026-12-07)


### Bug Fixes

* [#21](https://github.com/jirkapok/GasPlanner/issues/21) show duration validation of loaded too short segment in complex depths ([#144](https://github.com/jirkapok/GasPlanner/issues/144)) ([ba97d43](https://github.com/jirkapok/GasPlanner/commit/ba97d43a120f8854d65016bdb0c2d91f70cfac63))

## [0.26.1](https://github.com/jirkapok/GasPlanner/compare/v0.26.0...v0.26.1) (2026-11-25)

# [0.26.0](https://github.com/jirkapok/GasPlanner/compare/v0.25.3...v0.26.0) (2026-11-23)


### Bug Fixes

* bailout profile tab doesn't change the profile chart ([661b70d](https://github.com/jirkapok/GasPlanner/commit/661b70d57a2b429768c8d3382a803288219017b0))
* no empty bailout runtime after failed calculation ([651e037](https://github.com/jirkapok/GasPlanner/commit/651e037a544e25bcfb1b646ac4c2bf9d999ca165))
* rebreather loop holds setpoint in dry gas ([513ad5c](https://github.com/jirkapok/GasPlanner/commit/513ad5cecc6d513313d81162a5baaf4ec3d52cdc))
* **scuba-physics:** bailout ascent breathed as open circuit from the deepest point ([6dcd292](https://github.com/jirkapok/GasPlanner/commit/6dcd292720138e31cf982e3ed01ece3e1948f898))


### Features

* bailout runtime labeled in dive results ([25405d0](https://github.com/jirkapok/GasPlanner/commit/25405d01e95a49c252fcdeab92242848c62005c2))
* bailout runtime shown in dive results ([3b410b6](https://github.com/jirkapok/GasPlanner/commit/3b410b68c6438d25d8ec44195b7c0a83d0de05d6))
* chart names emergency ascent bailout for rebreather dives ([2e96b92](https://github.com/jirkapok/GasPlanner/commit/2e96b92ee8623e701b9b20c952dc68fe5a7fff52))

## [0.25.3](https://github.com/jirkapok/GasPlanner/compare/v0.25.2...v0.25.3) (2026-11-23)


### Bug Fixes

* new dive not selected in dive tabs ([3646d04](https://github.com/jirkapok/GasPlanner/commit/3646d043e9fbde27f0e88e11fa08667d277c5e68))

## [0.25.2](https://github.com/jirkapok/GasPlanner/compare/v0.25.1...v0.25.2) (2026-11-22)


### Bug Fixes

* heat map kept until new rest interval tissues are calculated ([41d9c7c](https://github.com/jirkapok/GasPlanner/commit/41d9c7c9a1b67ce54ea5f64bba782a2048b9c531))
* heat map of rest interval longer than 17 hours not shown ([1242b75](https://github.com/jirkapok/GasPlanner/commit/1242b7585eff64cb6f5500dd7df5a5f307cb9a4e))

## [0.25.1](https://github.com/jirkapok/GasPlanner/compare/v0.25.0...v0.25.1) (2026-11-20)


### Bug Fixes

* relaxed css budget error ([5485e16](https://github.com/jirkapok/GasPlanner/commit/5485e16f87eb8fab4d388df47a7421f4c47c96c7))

# [0.25.0](https://github.com/jirkapok/GasPlanner/compare/v0.24.2...v0.25.0) (2026-11-20)


### Features

* [#116](https://github.com/jirkapok/GasPlanner/issues/116) Show tissues for rest interval ([#142](https://github.com/jirkapok/GasPlanner/issues/142)) ([c9c5217](https://github.com/jirkapok/GasPlanner/commit/c9c5217b6e595f98467f526e299d81ced5c64c31))

## [0.24.2](https://github.com/jirkapok/GasPlanner/compare/v0.24.1...v0.24.2) (2026-11-14)


### Bug Fixes

* air break durations changed through options service ([ccd83b9](https://github.com/jirkapok/GasPlanner/commit/ccd83b9bb620145ba0bcb469c0b32c0388296afd))
* first dive tissues saturated at the dive altitude ([5a7c250](https://github.com/jirkapok/GasPlanner/commit/5a7c250df24311824d46eb6e3210115d6df9f86b))
* tank O2 pinned to Air by the new He content ([41a9b04](https://github.com/jirkapok/GasPlanner/commit/41a9b043f9b4e40a076819655fbf3d85cbc71397))

## [0.24.1](https://github.com/jirkapok/GasPlanner/compare/v0.24.0...v0.24.1) (2026-11-14)


### Bug Fixes

* [#138](https://github.com/jirkapok/GasPlanner/issues/138) consumption worker sends tank consumption in liters ([c53034d](https://github.com/jirkapok/GasPlanner/commit/c53034db0b9b9a3dfbfe036e9c6142b9ae8a9ac4))
* [#138](https://github.com/jirkapok/GasPlanner/issues/138) tank consumed bars as pressure drop from start pressure ([6a6eb6f](https://github.com/jirkapok/GasPlanner/commit/6a6eb6fadaba3e23ee051d5a61c08b0ee85599a5))
* [#138](https://github.com/jirkapok/GasPlanner/issues/138) tank copy keeps precise reserve volume ([aec193f](https://github.com/jirkapok/GasPlanner/commit/aec193fcf1b3414597ad192dd32409381a56a6b1))
* [#138](https://github.com/jirkapok/GasPlanner/issues/138) weight calculator restores start pressure with consumed gas ([a06d362](https://github.com/jirkapok/GasPlanner/commit/a06d36240af29a8655052f586359e674a1a88f41))

# [0.24.0](https://github.com/jirkapok/GasPlanner/compare/v0.23.0...v0.24.0) (2026-11-14)


### Features

* [#124](https://github.com/jirkapok/GasPlanner/issues/124) gas chart legend markers and bars styled like tank chart ([0987a57](https://github.com/jirkapok/GasPlanner/commit/0987a571a0db9adf3a178b198167dc3463b8aafb))
* [#124](https://github.com/jirkapok/GasPlanner/issues/124) gas chart shows missing gas in red after available gas ([3e44063](https://github.com/jirkapok/GasPlanner/commit/3e4406314b9e79f1301b7c4c01195afccf39c666))
* [#124](https://github.com/jirkapok/GasPlanner/issues/124) tank chart legend markers and shorter thicker rock bottom line ([6d820e5](https://github.com/jirkapok/GasPlanner/commit/6d820e50f09f691c25a1c6de453db3661f8d6df7))

# [0.23.0](https://github.com/jirkapok/GasPlanner/compare/v0.22.0...v0.23.0) (2026-11-13)


### Bug Fixes

* [#123](https://github.com/jirkapok/GasPlanner/issues/123) hover time hours and stale hover values on touch devices ([ef7282c](https://github.com/jirkapok/GasPlanner/commit/ef7282ce5bde412ca055bf0d14462b4f46d64c90))
* [#123](https://github.com/jirkapok/GasPlanner/issues/123) left align hover line with start padding ([21037dd](https://github.com/jirkapok/GasPlanner/commit/21037dd591e1d6df7198f682d0cb949e8a97e899))
* [#123](https://github.com/jirkapok/GasPlanner/issues/123) restore vertical hover line in profile chart ([a5a9c3d](https://github.com/jirkapok/GasPlanner/commit/a5a9c3dbf92643cd2a3c2aba1816fcb1748b81f3))


### Features

* [#123](https://github.com/jirkapok/GasPlanner/issues/123) colored circle markers in right aligned hover line ([d48d969](https://github.com/jirkapok/GasPlanner/commit/d48d96920032e831c8c041b2c1e90c63b9a84ecc))
* [#123](https://github.com/jirkapok/GasPlanner/issues/123) extract profile chart hover values ([12fb7bd](https://github.com/jirkapok/GasPlanner/commit/12fb7bd37b22ede8e2d032a9e6828aeaf0f21546))
* [#123](https://github.com/jirkapok/GasPlanner/issues/123) hover values above profile chart in compare dives page ([3438464](https://github.com/jirkapok/GasPlanner/commit/34384641e32d48318c9523419a6e166ce2a916e5))
* [#123](https://github.com/jirkapok/GasPlanner/issues/123) legend like line samples in profile chart hover line ([1603228](https://github.com/jirkapok/GasPlanner/commit/16032280a1b98ededff167b36e4fd9a847a4739b))
* [#123](https://github.com/jirkapok/GasPlanner/issues/123) show profile chart hover values above the chart ([edf6806](https://github.com/jirkapok/GasPlanner/commit/edf680619fa9bb635e4467ac1bd9f47b6b11d162))
* [#123](https://github.com/jirkapok/GasPlanner/issues/123) wider spacing between profile chart hover values ([8033c2f](https://github.com/jirkapok/GasPlanner/commit/8033c2fe22ae4216b401992c2cc42fe42fdebec0))

# [0.22.0](https://github.com/jirkapok/GasPlanner/compare/v0.21.0...v0.22.0) (2026-11-12)


### Bug Fixes

* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) ignore stale consumption results ([f3b12ae](https://github.com/jirkapok/GasPlanner/commit/f3b12ae6f956a7e65ea3bbcfa3d37d44367ae7d3))
* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) show eCCR setpoints error at the setpoint changed last ([f503c56](https://github.com/jirkapok/GasPlanner/commit/f503c5648ebae4e1b3d2a20634cef2b4278d86bd))
* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) unique ids of rebreather options ([1f5e4c5](https://github.com/jirkapok/GasPlanner/commit/1f5e4c559231d2caaf5e2c828cb2aa2d1c815401))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) bailout loop uses ascent setpoint after the deepest point ([99ff0e2](https://github.com/jirkapok/GasPlanner/commit/99ff0e21fe435b5d2ef175ce3199a6682b39d9d7))


### Features

* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) breathing circuit in dive titles ([89afd5e](https://github.com/jirkapok/GasPlanner/commit/89afd5ec143ce7798f6082e0d205c7ec3ca5e402))
* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) consumed tanks grouped to rebreather and bailout tanks ([1913d94](https://github.com/jirkapok/GasPlanner/commit/1913d9419e169b807f67b270501ab740e5f6c4dc))
* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) default rebreather oxygen tank template in metric and imperial units ([83a1deb](https://github.com/jirkapok/GasPlanner/commit/83a1deb9f20db0c1bdfb547db92dadb612f0aca0))
* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) rebreather and bailout profile tabs in waypoints table ([5aab8e1](https://github.com/jirkapok/GasPlanner/commit/5aab8e18bb6ae3fa4df0a2902eb8b7a9c99e3bf3))
* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) show loop ppO2 out of range in dive issues ([2bb7c6e](https://github.com/jirkapok/GasPlanner/commit/2bb7c6e2276a3aaf4a98f6ce60c372c3fb394dec))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) loop ppO2 out of range event ([fe70d50](https://github.com/jirkapok/GasPlanner/commit/fe70d50abaf79f789d6597f5b41e0de4ce74037d))

# [0.21.0](https://github.com/jirkapok/GasPlanner/compare/v0.20.0...v0.21.0) (2026-11-12)


### Bug Fixes

* **planner:** [#134](https://github.com/jirkapok/GasPlanner/issues/134) escape help image alternative text ([136d630](https://github.com/jirkapok/GasPlanner/commit/136d630facf9c31fb2b83af362843d41fc995c8b))
* signals followup ([c1b60f2](https://github.com/jirkapok/GasPlanner/commit/c1b60f2996af691d4ecbb48b04094609d2a75a0e))
* tank consumption copied by tank id ([3df7d73](https://github.com/jirkapok/GasPlanner/commit/3df7d73e6818be7d90d804567c104ef96ddd8d22))
* weight calculator start pressure in bars in imperial units ([8ccda21](https://github.com/jirkapok/GasPlanner/commit/8ccda21f701e776a88be8405e58e090a5bcfe7a5))


### Features

* **planner:** [#134](https://github.com/jirkapok/GasPlanner/issues/134) docs markdown extension for marked 18 ([b0edad0](https://github.com/jirkapok/GasPlanner/commit/b0edad099aa68c290e85ee439cba0bc93f864717))

# [0.20.0](https://github.com/jirkapok/GasPlanner/compare/v0.19.1...v0.20.0) (2026-11-10)


### Features

* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) eCCR options state ([624ce99](https://github.com/jirkapok/GasPlanner/commit/624ce9948dca09763075219b1ef3114b40131dee))
* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) eCCR tanks card and options component ([aca0884](https://github.com/jirkapok/GasPlanner/commit/aca0884c15318c7dcc2ebcbb80022dad37ae24ba))
* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) eCCR url, validation and normalization ([80f9fd0](https://github.com/jirkapok/GasPlanner/commit/80f9fd096b2b58aa0160fb4519acd9232a8eaf28))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) eCCR breathing model ([2a89c6d](https://github.com/jirkapok/GasPlanner/commit/2a89c6d6b415e1a45701b5c9ffc3ae86312aa80b))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) eCCR deco setpoint and consumption ([bda8beb](https://github.com/jirkapok/GasPlanner/commit/bda8bebad9c2af07534ce175769cf07d76fd3c7e))


### Performance Improvements

* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) eCCR options use default OnPush change detection ([35aca73](https://github.com/jirkapok/GasPlanner/commit/35aca7346079443c97a712c6534cf9a9c6aa3a69))

## [0.19.1](https://github.com/jirkapok/GasPlanner/compare/v0.19.0...v0.19.1) (2026-11-10)


### Bug Fixes

* failed calculation keeps old emergency ascent ([2b5039c](https://github.com/jirkapok/GasPlanner/commit/2b5039c126961d8acdf6081f098ec6aede83885c))


### Performance Improvements

* switch components to OnPush change detection ([3462180](https://github.com/jirkapok/GasPlanner/commit/346218030f2f44212a9d9ea5ac6397f1c24cb5e4))

# [0.19.0](https://github.com/jirkapok/GasPlanner/compare/v0.18.2...v0.19.0) (2026-11-10)


### Features

* show nitrogen points over the limit in ICD warning ([#136](https://github.com/jirkapok/GasPlanner/issues/136)) ([4fcb6d9](https://github.com/jirkapok/GasPlanner/commit/4fcb6d91ff835aaa01788338f47b413ad577148d))

## [0.18.2](https://github.com/jirkapok/GasPlanner/compare/v0.18.1...v0.18.2) (2026-11-10)


### Bug Fixes

* typos in isobaric counter diffusion warning ([#137](https://github.com/jirkapok/GasPlanner/issues/137)) ([2ae7b16](https://github.com/jirkapok/GasPlanner/commit/2ae7b168c5be0e471e89aa34aafe1c626f1257c2))

## [0.18.1](https://github.com/jirkapok/GasPlanner/compare/v0.18.0...v0.18.1) (2026-11-04)


### Bug Fixes

* [#133](https://github.com/jirkapok/GasPlanner/issues/133) diff chart upon direct visit ([#135](https://github.com/jirkapok/GasPlanner/issues/135)) ([cf0718d](https://github.com/jirkapok/GasPlanner/commit/cf0718dcdd3d0d1603df091fbfe9dc221293f8dc))

# [0.18.0](https://github.com/jirkapok/GasPlanner/compare/v0.17.2...v0.18.0) (2026-11-01)


### Features

* [#125](https://github.com/jirkapok/GasPlanner/issues/125) visualize both selected segments in compare chart ([#131](https://github.com/jirkapok/GasPlanner/issues/131)) ([9a3c3ac](https://github.com/jirkapok/GasPlanner/commit/9a3c3ace07c48654119ab37c3a2adfb3ac7e2cdb))

## [0.17.2](https://github.com/jirkapok/GasPlanner/compare/v0.17.1...v0.17.2) (2026-10-26)


### Performance Improvements

* remove zone.js ([de551ef](https://github.com/jirkapok/GasPlanner/commit/de551ef82392292364ce5964670360e0123d26cc))

## [0.17.1](https://github.com/jirkapok/GasPlanner/compare/v0.17.0...v0.17.1) (2026-10-25)


### Bug Fixes

* add missing qr code modal localization texts ([e9fca59](https://github.com/jirkapok/GasPlanner/commit/e9fca59c5af2f6a9ee64385030334d5909476418))

# [0.17.0](https://github.com/jirkapok/GasPlanner/compare/v0.16.1...v0.17.0) (2026-10-25)


### Features

* [#120](https://github.com/jirkapok/GasPlanner/issues/120) extend sharing options ([#130](https://github.com/jirkapok/GasPlanner/issues/130)) ([28f6908](https://github.com/jirkapok/GasPlanner/commit/28f69088c8d1912c6d1e47ed93231b404598a1db))

## [0.16.1](https://github.com/jirkapok/GasPlanner/compare/v0.16.0...v0.16.1) (2026-10-23)


### Bug Fixes

* dashboard heat map not drawn after switching it on ([4d218b2](https://github.com/jirkapok/GasPlanner/commit/4d218b271ecbd5b5b901ba15855e754580b59aea))
* Fixed error while rendering heatmap in Diff page ([83ce9d7](https://github.com/jirkapok/GasPlanner/commit/83ce9d7637c5ea1a70b82391cd87b6e3b13e38bc))

# [0.16.0](https://github.com/jirkapok/GasPlanner/compare/v0.15.0...v0.16.0) (2026-10-23)


### Features

* [#114](https://github.com/jirkapok/GasPlanner/issues/114) Compare dives by end of profile ([#122](https://github.com/jirkapok/GasPlanner/issues/122)) ([4500403](https://github.com/jirkapok/GasPlanner/commit/45004037454d9e418b25103c437695393f5279be))

# [0.15.0](https://github.com/jirkapok/GasPlanner/compare/v0.14.0...v0.15.0) (2026-10-20)


### Features

* [#106](https://github.com/jirkapok/GasPlanner/issues/106) computer ascent speed ([06e5753](https://github.com/jirkapok/GasPlanner/commit/06e57532dafa25a5a489749c0085a984b98a25c0))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) computer high ascent speed warning ([3308757](https://github.com/jirkapok/GasPlanner/commit/3308757893fbaa0883612b82a92cb88732a6a127))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) computer tissues loading ([730836c](https://github.com/jirkapok/GasPlanner/commit/730836c14af28df413798e1c93c0432d4b78fb60))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) leading tissues loading from tissues sample ([90e8f1e](https://github.com/jirkapok/GasPlanner/commit/90e8f1e754e921d91c2e7e4ce498674ae66b08ce))


### Performance Improvements

* [#106](https://github.com/jirkapok/GasPlanner/issues/106) pass tissues history to computer without conversion ([8615e11](https://github.com/jirkapok/GasPlanner/commit/8615e11bdbbe3ae6f299af2f5948d1052ce43b28))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) transfer tissues history to workers packed in one array ([69584ce](https://github.com/jirkapok/GasPlanner/commit/69584ceb1e067aa2078154a48ae5ae3e0c7ffba7))

# [0.14.0](https://github.com/jirkapok/GasPlanner/compare/v0.13.1...v0.14.0) (2026-10-19)


### Bug Fixes

* [#106](https://github.com/jirkapok/GasPlanner/issues/106) dive computer points can be iterated repeatedly ([88539d2](https://github.com/jirkapok/GasPlanner/commit/88539d22c5812fc6ce83dbeaea29e3d25a9e9d88))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) exclude performance spec from interactive test run ([df359a7](https://github.com/jirkapok/GasPlanner/commit/df359a76885842be6f6e24dd9a6ed977bb6210e4))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) ignore events of cancelled computer worker ([6fa360e](https://github.com/jirkapok/GasPlanner/commit/6fa360ed7ce8923fd877816c2b3db5e56d97ce0a))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) require calculated dive data when updating dive results ([c2d8db6](https://github.com/jirkapok/GasPlanner/commit/c2d8db66803e345e64e8432d8b9501d7783014a4))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) restore ceilings transferred to computer worker ([67c7da3](https://github.com/jirkapok/GasPlanner/commit/67c7da300a7f2f4c65171980b0b9f5d5e61adb84))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) type dive computer points generator ([070c2fa](https://github.com/jirkapok/GasPlanner/commit/070c2fa43c6be66f6c81d843cf0e9118cd74e941))


### Features

* [#106](https://github.com/jirkapok/GasPlanner/issues/106) average depth for every second of the profile ([625047e](https://github.com/jirkapok/GasPlanner/commit/625047eb2da9db182f6c6c8592628139dafaf38b))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) calculate computer data in background worker ([1813bd4](https://github.com/jirkapok/GasPlanner/commit/1813bd43f4a25dc7ab53e7c7d621f8ae6723c1ad))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) computer events from dive results ([9d9f319](https://github.com/jirkapok/GasPlanner/commit/9d9f319e0fb4425a331889c0200e34581a60303a))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) computer next stop ([0d568f3](https://github.com/jirkapok/GasPlanner/commit/0d568f34965c2fc7ae1e18e59711e009c24df5e5))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) computer profile maximum and average depth ([ba31aec](https://github.com/jirkapok/GasPlanner/commit/ba31aecf4d1e90c9596ec6a664ecfef8839fd6d9))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) computer profile service for selected dive ([a3aa502](https://github.com/jirkapok/GasPlanner/commit/a3aa5028ef04f3add3d22074b602e6514bb9e2cc))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) computer stop events ([463d440](https://github.com/jirkapok/GasPlanner/commit/463d44003d4a3c759f6cab40e3b8e5fcbc276093))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) computer time to surface till end of the dive ([dd9265c](https://github.com/jirkapok/GasPlanner/commit/dd9265ccb21f476fcea6336564fe8960d45721ab))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) dive computer data of calculated dive in scuba-physics ([de24adf](https://github.com/jirkapok/GasPlanner/commit/de24adf52df13e87b608931f8e7f6767e4809ce3))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) keep calculated profile and all events of the dive ([96176a7](https://github.com/jirkapok/GasPlanner/commit/96176a7e17e76cf909023b30bc0843e1d4d12158))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) mandatory stop ends at the beginning of safety stop ([82617cf](https://github.com/jirkapok/GasPlanner/commit/82617cfae56f6d78224290f86216409abb4d5cdf))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) no decompression limit for every second of the dive ([8a25920](https://github.com/jirkapok/GasPlanner/commit/8a2592023586480d7581248485d55a0731ddc666))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) no decompression limits of calculated profile ([6847d7e](https://github.com/jirkapok/GasPlanner/commit/6847d7e8ccd763dfcd1421d8ff399ba6aeea27ef))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) profile chart average depth by library average depth ([dbac15e](https://github.com/jirkapok/GasPlanner/commit/dbac15e3b04b26b1a4b1cbab9458b825ddd38d12))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) report computer data and progress every 200 ms ([9c97c75](https://github.com/jirkapok/GasPlanner/commit/9c97c75c09a174b8290238957728c8f958af95e7))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) sample computer data in scuba-physics ([d79f8ea](https://github.com/jirkapok/GasPlanner/commit/d79f8ea0c8ff409ec678b728c26694e83ebb1255))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) sample computer profile for every second of the dive ([18995a8](https://github.com/jirkapok/GasPlanner/commit/18995a80b43a81a9109d170e93c5f0c5780d6384))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) stop is any flat segment with ceiling closer than stop distance ([340a989](https://github.com/jirkapok/GasPlanner/commit/340a98964da8eae484055e208c3a78c97220bf89))
* [#106](https://github.com/jirkapok/GasPlanner/issues/106) stream computer no decompression limit ([85af8c3](https://github.com/jirkapok/GasPlanner/commit/85af8c3d3df3b9f7aaccea00475981bcc3e27403))

## [0.13.1](https://github.com/jirkapok/GasPlanner/compare/v0.13.0...v0.13.1) (2026-10-17)


### Bug Fixes

* Fix sidebar preformatted overflow bug ([#121](https://github.com/jirkapok/GasPlanner/issues/121)) ([b0dfded](https://github.com/jirkapok/GasPlanner/commit/b0dfded70f9a21008e88836a443d2daf04a5254c))

# [0.13.0](https://github.com/jirkapok/GasPlanner/compare/v0.12.0...v0.13.0) (2026-10-15)


### Features

* [#36](https://github.com/jirkapok/GasPlanner/issues/36) identify mix in gas blender when only adding top mix ([#118](https://github.com/jirkapok/GasPlanner/issues/118)) ([af5273a](https://github.com/jirkapok/GasPlanner/commit/af5273a4d401136502a2223a9353d3c694480cbc))

# [0.12.0](https://github.com/jirkapok/GasPlanner/compare/v0.11.0...v0.12.0) (2026-10-14)


### Bug Fixes

* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) mCCR options kept rendered like pSCR options ([5f17cf2](https://github.com/jirkapok/GasPlanner/commit/5f17cf21960fdbc314665fdf0f2e47247e30d7d3))


### Features

* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) mCCR options and tanks preparation ([62e9145](https://github.com/jirkapok/GasPlanner/commit/62e9145676ab6a9b724ce50bdf34c9624d26a3ee))
* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) mCCR tanks card and options components ([2214c30](https://github.com/jirkapok/GasPlanner/commit/2214c30e0c0c5b2e67ec6ef86b0e89ca2969d3c2))
* **planner:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) mCCR url, validation and normalization ([e50a542](https://github.com/jirkapok/GasPlanner/commit/e50a54213e6c33d3dfd972ae4ad3fad45e290b88))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) mCCR breathing model ([a52dc20](https://github.com/jirkapok/GasPlanner/commit/a52dc2017276a1a9351b3fc3291476aa35eb96f2))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) mCCR oxygen and diluent consumption ([610a6e9](https://github.com/jirkapok/GasPlanner/commit/610a6e95022079a220feeee356db71c60add39b2))

# [0.11.0](https://github.com/jirkapok/GasPlanner/compare/v0.10.1...v0.11.0) (2026-10-14)


### Bug Fixes

* [#26](https://github.com/jirkapok/GasPlanner/issues/26) dives recalculated with invalid tanks or rebreather options ([ad22d63](https://github.com/jirkapok/GasPlanner/commit/ad22d638a9e68b5e613c93e246609b747c37776e))
* [#26](https://github.com/jirkapok/GasPlanner/issues/26) high ppO2 shown as error in dive issues ([896a5e4](https://github.com/jirkapok/GasPlanner/commit/896a5e4c25f3cb83997a60582528b9cf81b763e7))
* [#26](https://github.com/jirkapok/GasPlanner/issues/26) ignore redundant rebreather url values ([389ede3](https://github.com/jirkapok/GasPlanner/commit/389ede3fe44067b4ace0160ede0d6410d4ff3516))
* [#26](https://github.com/jirkapok/GasPlanner/issues/26) metabolic O2 input step by units rounding ([50e640a](https://github.com/jirkapok/GasPlanner/commit/50e640a71f149bfd4683fa5ae20a9c0589d66a15))
* [#26](https://github.com/jirkapok/GasPlanner/issues/26) stale rebreather form, unsupported circuits in url and imperial metabolic O2 range ([703eb82](https://github.com/jirkapok/GasPlanner/commit/703eb82e62dc6675eb4cbe2f2c1f33448ca74645))
* [#26](https://github.com/jirkapok/GasPlanner/issues/26) switch to simple view not saved to preferences ([698c095](https://github.com/jirkapok/GasPlanner/commit/698c095a43439a22708cfb660a989190f467703f))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) emergency ascent breathes the loop until bailout ([b37d382](https://github.com/jirkapok/GasPlanner/commit/b37d382dc667b5afeb09d18e48023b307d82d0ba))


### Features

* [#26](https://github.com/jirkapok/GasPlanner/issues/26) calculate pSCR dives in planner workers ([cd47804](https://github.com/jirkapok/GasPlanner/commit/cd4780415f379a511f944d9fb97c9599c14cc9e4))
* [#26](https://github.com/jirkapok/GasPlanner/issues/26) error marks on tanks card tabs ([28754e0](https://github.com/jirkapok/GasPlanner/commit/28754e05a853cec31ce146ce2a932dc5f3923d94))
* [#26](https://github.com/jirkapok/GasPlanner/issues/26) metabolic O2 maximum 4 l/min ([6047e54](https://github.com/jirkapok/GasPlanner/commit/6047e549196b869afc573b66755f6a762785ffc0))
* [#26](https://github.com/jirkapok/GasPlanner/issues/26) rebreather type selection and pSCR options in tanks card ([92ab4a9](https://github.com/jirkapok/GasPlanner/commit/92ab4a93e1a163b8eba6c7b657b15f18c32e5dc2))
* [#26](https://github.com/jirkapok/GasPlanner/issues/26) rebreather url group, validation and saved settings ([d79e04d](https://github.com/jirkapok/GasPlanner/commit/d79e04d0de4871ce4bd92c30c7be9a8aff806db8))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) consumption by gas uses breathing model ([4fe3f09](https://github.com/jirkapok/GasPlanner/commit/4fe3f091a98b8d9cea7652aeb9963fb96f89a705))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) low ppO2 warning for hypoxic rebreather loop ([36b4fe9](https://github.com/jirkapok/GasPlanner/commit/36b4fe9d63e32b7eedc6c660490524929b0b9810))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) pSCR breathing model ([c0b14af](https://github.com/jirkapok/GasPlanner/commit/c0b14afedfb400dd64f8c967c25c6b345f63ab3b))

## [0.10.1](https://github.com/jirkapok/GasPlanner/compare/v0.10.0...v0.10.1) (2026-10-13)


### Bug Fixes

* [#49](https://github.com/jirkapok/GasPlanner/issues/49) limit tank size to one decimal place ([#117](https://github.com/jirkapok/GasPlanner/issues/117)) ([81d997a](https://github.com/jirkapok/GasPlanner/commit/81d997ac350eb84083bd6024ed01fac8b61e9fa5))

# [0.10.0](https://github.com/jirkapok/GasPlanner/compare/v0.9.0...v0.10.0) (2026-10-04)


### Features

* [#108](https://github.com/jirkapok/GasPlanner/issues/108) Replace help popup by sidebar ([#113](https://github.com/jirkapok/GasPlanner/issues/113)) ([1b33b51](https://github.com/jirkapok/GasPlanner/commit/1b33b51430ca0c879e0ba9ed3393b4c019d91b89))

# [0.9.0](https://github.com/jirkapok/GasPlanner/compare/v0.8.2...v0.9.0) (2026-10-02)


### Features

* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) breathing model abstraction ([e1fb290](https://github.com/jirkapok/GasPlanner/commit/e1fb2908b9770c1a0e980c965e14ce08247c3dca))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) density and events by inspired gas, export breathing model ([3d79caf](https://github.com/jirkapok/GasPlanner/commit/3d79caf19d9d01ae5235acde8deae695260edd04))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) generic rebreather formulas ([164bba7](https://github.com/jirkapok/GasPlanner/commit/164bba7594e4fc1cf14ec0f78136858cb66a94b4))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) rebreather loop gas ([e497194](https://github.com/jirkapok/GasPlanner/commit/e497194a45f293b288651844d752b25c92a702bf))
* **scuba-physics:** [#26](https://github.com/jirkapok/GasPlanner/issues/26) rebreather options ([9da44b0](https://github.com/jirkapok/GasPlanner/commit/9da44b04b6c0758e5a6738f16b281053241c935d))

## [0.8.2](https://github.com/jirkapok/GasPlanner/compare/v0.8.1...v0.8.2) (2026-10-02)


### Bug Fixes

* [#22](https://github.com/jirkapok/GasPlanner/issues/22) alternate overlapping event labels in profile chart ([#111](https://github.com/jirkapok/GasPlanner/issues/111)) ([68a4ed5](https://github.com/jirkapok/GasPlanner/commit/68a4ed5d92549a596e82fa2bae01effbe5f2407f))

## [0.8.1](https://github.com/jirkapok/GasPlanner/compare/v0.8.0...v0.8.1) (2026-10-01)


### Bug Fixes

* components used isolated copies of shared services, losing settings, quiz progress and units ([22259a6](https://github.com/jirkapok/GasPlanner/commit/22259a6620be854d87c346b6ce55c5477549f48a))
* dive tabs title rounds depth and duration to one decimal ([de8e698](https://github.com/jirkapok/GasPlanner/commit/de8e69831627f40320768ca3215dc7bd74393cdf))

# [0.8.0](https://github.com/jirkapok/GasPlanner/compare/v0.7.1...v0.8.0) (2026-10-01)


### Features

* [#66](https://github.com/jirkapok/GasPlanner/issues/66) extend deepest segment by +5 m and/or +5 min ([02df52b](https://github.com/jirkapok/GasPlanner/commit/02df52bc34f5a7f47785017ac0cd9d9072eb8ca0))

## [0.7.1](https://github.com/jirkapok/GasPlanner/compare/v0.7.0...v0.7.1) (2026-09-30)


### Bug Fixes

* typo in compartment 4 and 5 ([#109](https://github.com/jirkapok/GasPlanner/issues/109)) ([4e1442d](https://github.com/jirkapok/GasPlanner/commit/4e1442d344b328cc1adf2197baa9d595b153236b))

# [0.7.0](https://github.com/jirkapok/GasPlanner/compare/v0.6.2...v0.7.0) (2026-09-30)


### Features

* [#25](https://github.com/jirkapok/GasPlanner/issues/25) consumed gas in liters per gas ([97afb8e](https://github.com/jirkapok/GasPlanner/commit/97afb8e52066fb4b84454448de9db7c1980a29f8))

## [0.6.2](https://github.com/jirkapok/GasPlanner/compare/v0.6.1...v0.6.2) (2026-09-26)


### Bug Fixes

* fixed build pipeline resolved previous version ([2f5d6d5](https://github.com/jirkapok/GasPlanner/commit/2f5d6d5721c31aa3160d1c61ca83dfed9c43554d))

## [0.6.1](https://github.com/jirkapok/GasPlanner/compare/v0.6.0...v0.6.1) (2026-09-26)


### Bug Fixes

* Fixed deployment of pwa inconsistent version numbers ([46524a5](https://github.com/jirkapok/GasPlanner/commit/46524a58d552b7b0d9e0db5165974db934b90e10))

# [0.6.0](https://github.com/jirkapok/GasPlanner/compare/v0.5.0...v0.6.0) (2026-09-26)


### Features

* [#45](https://github.com/jirkapok/GasPlanner/issues/45) round runtime at end of stops to minutes ([f2d415a](https://github.com/jirkapok/GasPlanner/commit/f2d415a48f137f6a2e59f09fb7757d2df0bf7fe1))

# [0.5.0](https://github.com/jirkapok/GasPlanner/compare/v0.4.2...v0.5.0) (2026-09-25)


### Features

* [#90](https://github.com/jirkapok/GasPlanner/issues/90) CNS residual between dives and 24 hour limit ([2229fc1](https://github.com/jirkapok/GasPlanner/commit/2229fc1e8b588aefccb737b8adfff8d8fc14cc19))

## [0.4.2](https://github.com/jirkapok/GasPlanner/compare/v0.4.1...v0.4.2) (2026-09-24)

## [0.4.1](https://github.com/jirkapok/GasPlanner/compare/v0.4.0...v0.4.1) (2026-09-24)


### Bug Fixes

* [#20](https://github.com/jirkapok/GasPlanner/issues/20) tabs overlap with menu at 780px viewport width ([99a10d7](https://github.com/jirkapok/GasPlanner/commit/99a10d7bcce5b18ca428e7f303278b4c1fa930e6))
* [#23](https://github.com/jirkapok/GasPlanner/issues/23) heatmap chart doesn't expand to full width on first load ([34686cf](https://github.com/jirkapok/GasPlanner/commit/34686cfe64eaed8626f3e9afecf4f0e98ceb370d))

# [0.4.0](https://github.com/jirkapok/GasPlanner/compare/v0.3.1...v0.4.0) (2026-09-24)


### Bug Fixes

* [#30](https://github.com/jirkapok/GasPlanner/issues/30) localize surface interval placeholder text ([1be7b6e](https://github.com/jirkapok/GasPlanner/commit/1be7b6e6a75d01fdfb87567aac0b45f865a79dc7))
* [#30](https://github.com/jirkapok/GasPlanner/issues/30) register the service worker so all languages work offline ([112fed6](https://github.com/jirkapok/GasPlanner/commit/112fed6640452d641dbfed28ee750363bdfe1d6b))
* [#30](https://github.com/jirkapok/GasPlanner/issues/30) show colored country flags in language dropdown ([232afac](https://github.com/jirkapok/GasPlanner/commit/232afac0552f82ba15ad0333386455970549a288))
* [#30](https://github.com/jirkapok/GasPlanner/issues/30) unsubscribe QuizService from onLangChange on destroy ([3bc41c1](https://github.com/jirkapok/GasPlanner/commit/3bc41c1bf039c8c640bafa019b807da2ba695961))
* [#30](https://github.com/jirkapok/GasPlanner/issues/30) update current quiz question text on language switch ([21fa560](https://github.com/jirkapok/GasPlanner/commit/21fa560419de42d94a411246bc6e3276058180d8))


### Features

* [#30](https://github.com/jirkapok/GasPlanner/issues/30) add runtime localization with language switcher ([a9954df](https://github.com/jirkapok/GasPlanner/commit/a9954df70c0f1c9e8f638948985644422c9bf709))
* [#30](https://github.com/jirkapok/GasPlanner/issues/30) localize all component templates for all languages ([d1a2bda](https://github.com/jirkapok/GasPlanner/commit/d1a2bda9c6d89ef9cbb0edba324df1626051642d))
* [#30](https://github.com/jirkapok/GasPlanner/issues/30) localize Plotly dive-profile charts ([cb2fe2e](https://github.com/jirkapok/GasPlanner/commit/cb2fe2e38c7dbbd19046216f77bd1d3069135ecd))
* [#30](https://github.com/jirkapok/GasPlanner/issues/30) localize the learn page and quiz questions ([76e62f3](https://github.com/jirkapok/GasPlanner/commit/76e62f34ff32990b9a5f67461992aceb7a666760))
* [#30](https://github.com/jirkapok/GasPlanner/issues/30) make number pipes locale-aware ([a352318](https://github.com/jirkapok/GasPlanner/commit/a352318339a414d17afe2328923163560710fda7))

## [0.3.1](https://github.com/jirkapok/GasPlanner/compare/v0.3.0...v0.3.1) (2026-09-23)

# [0.3.0](https://github.com/jirkapok/GasPlanner/compare/v0.2.0...v0.3.0) (2026-09-22)


### Features

* upgrade Angular to v21 ([536d6b2](https://github.com/jirkapok/GasPlanner/commit/536d6b2d2d1945f6759194f483ae7800080a9b2b))
* upgrade Angular to v22 ([9392f3a](https://github.com/jirkapok/GasPlanner/commit/9392f3a6063a1361bca15197ee1a9b16b1608f40))

# [0.2.0](https://github.com/jirkapok/GasPlanner/compare/v0.1.38...v0.2.0) (2026-09-21)


### Features

* real bas blender ([a7b71b0](https://github.com/jirkapok/GasPlanner/commit/a7b71b07ec7c27f055d241659bffed42ad8ba602))

## [0.1.38](https://github.com/jirkapok/GasPlanner/compare/v0.1.37...v0.1.38) (2026-04-15)


### Bug Fixes

* weight calculator wrong usage of consumed amount ([66b2932](https://github.com/jirkapok/GasPlanner/commit/66b2932e59180bcf4ea134bfe945e9c8d42fa694))

## [0.1.37](https://github.com/WortoxCZ/GasPlanner/compare/v0.1.36...v0.1.37) (2026-03-30)


### Bug Fixes

* Show highest ceiling only in case it is not 0 m ([d565fa7](https://github.com/WortoxCZ/GasPlanner/commit/d565fa7012e711a8c95eb9848f00489281f393c2))

## [0.1.37](https://github.com/jirkapok/GasPlanner/compare/v0.1.36...v0.1.37) (2026-02-28)


### Bug Fixes

* Show highest ceiling only in case it is not 0 m ([d565fa7](https://github.com/jirkapok/GasPlanner/commit/d565fa7012e711a8c95eb9848f00489281f393c2))
