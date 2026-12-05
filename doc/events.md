# Events causing errors and warnings

In case of any issue with the plan, Notification messages are shown below the dive table colored by red for errors and yellow for warnings. Warning should be understood so that the dive isn't optimal and there is low risk of problems. Error means that the plan doesn't make sense or will probably end in death. There are also informative messages.

| Event                                                            | Risk                                                                                                                                                  | Solution                                                                       |
|------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|
| Not enough gas                                                   | Easy, right?                                                                                                                                          | Provide more tanks, use larger tank or reduce planned depth or duration        |
| High ppO2                                                        | High content of oxygen increase risk of oxygen toxicity which may cause convulsions, drowning or dead                                                 | Use gas with lower oxygen content or reduce planned depth                      |
| Low ppO2                                                         | At that point the gas is hypoxic and may cause drowning or death if partial pressure of oxygen is below 0.18                                    | Use gas with higher oxygen content at these depths                             |
| Loop ppO2 out of range                                           | Rebreather only: the loop ppO2 is hypoxic (below 0.18) or higher than the maximum (deco) ppO2, see [Rebreather](./rebreather.md)                 | Change the setpoint or use diluent (supply gas) with different oxygen content  |
| High ascent speed                                                | User defined part of the dive with high risk of micro-bubbles which cause higher risk of DCS                                                          | Enlarge the ascent duration                                                    |
| High descent speed                                               | Higher risk of ear (or other cavities) barotrauma                                                                                                     | Enlarge the descent duration                                                   |
| Broken ceiling                                                   | In user defined part of the dive profile you reach lower depth than current ceiling, which increases risk of DCS                                      | Fix the profile, so always stay below the ceiling                             |
| Narcotic depth exceeded                                          | Even though the gas is breathable at this depth, there is higher risk of gas narcotic effects. Usually this applies to deep air dives                      | Plan shallower dive or use gas for higher depths (Trimix)                      |
| Switch to gas with higher N2 content                             | There is a risk of Isobaric counter diffusion                                                                                                         | Choose another decompression gas with lower nitrogen content                   |
| Long oxygen exposure causing 80 % of CNS limit reached           | There is a risk of CNS toxicity symptoms                                                                                                              | Choose gases with lower oxygen content or reduce target depth                  |
| Long oxygen exposure causing 80 % of OTU limit reached (260 OTU) | There is a risk of OTU toxicity symptoms                                                                                                              | Choose gases with lower oxygen content or reduce target depth                  |
| High gas density                                                 | Causes high work of breathing and results in high partial pressures of arterial CO2, which can cause narcosis, hypercapnia and loss of consciousness. | Reduce target depth or use gas with higher helium content (i.e. lower density).|
| Minimum depth                                                    | Dive executed for long time in shallow depth may lead to saturation diving. Recreational diving no longer applied to that exposures                   | Reduce duration of the dive                                                    |
| Maximum depth                                                    | The algorithm wasn't tested enough on real life data for depths higher than 120 meters (393 ft). Even it may work, it is not verified.                | Reduce the maximum depth                                                       |

> The CNS limit used by the CNS warning depends on the `CNS limits` dive option: NOAA (default) or the revised 2025 limits (Hoyt et al.), which relax the limit only up to ppO2 1.3 bar. See [Dive options](./plan_options.md#gases) and [Oxygen toxicity](./diveinfo.md#oxygen-toxicity).

> This is the main purpose of this application: to reduce these risks!

Read more about

* [Decompression sickness](https://en.wikipedia.org/wiki/Decompression_sickness) (DCS)
* [Cavities bartrauma](https://en.wikipedia.org/wiki/Barotrauma)
* [Oxygen toxicity](https://en.wikipedia.org/wiki/Oxygen_toxicity#Underwater)
* [Hypooxia](https://en.wikipedia.org/wiki/Hypoxia_(medical))
* [Isobaric counter diffusion](https://en.wikipedia.org/wiki/Isobaric_counterdiffusion)
* [Gas density](https://dan.org/alert-diver/article/performance-under-pressure/)
