import { z } from 'zod';

/** Number limited by the validation range, with a readable message */
export const inRange = (range: [number, number], unit: string, description: string): z.ZodNumber => {
    const message = `Must be between ${range[0]} and ${range[1]} ${unit}`.trimEnd();
    return z.number()
        .min(range[0], { error: message })
        .max(range[1], { error: message })
        .describe(description);
};
