import { GasLimit } from 'scuba-physics';

export class TextConstants {
    public static readonly depthConverterWarning = 'textConstants.depthConverterWarning';
    public static readonly cnsOverOneThousand = 'textConstants.cnsOverOneThousand';

    /** Translation key of the gas limit name, shared by the settings and the dive issues */
    public static gasLimitName(limit?: GasLimit): string {
        return limit === undefined ? 'gasLimit.noLimit' : `gasLimit.${limit}`;
    }
}
