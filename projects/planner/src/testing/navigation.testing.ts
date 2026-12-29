import { ComponentFixture } from '@angular/core/testing';

/** Destroys the component as the router does, test bed would keep its element in the page */
export const navigateAway = <T>(fixture: ComponentFixture<T>): void => {
    (fixture.nativeElement as HTMLElement).remove();
    fixture.destroy();
};

/** Runs the action and returns reasons of all promise rejections, which nobody handled till the promises settled */
export const unhandledRejections = async (action: () => void): Promise<unknown[]> => {
    const rejections: unknown[] = [];
    const collect = (event: PromiseRejectionEvent): void => {
        rejections.push(event.reason);
        event.preventDefault();
    };
    window.addEventListener('unhandledrejection', collect);

    try {
        action();
        // lets lazy loaded Plotly and its promises settle
        await new Promise((resolve) => setTimeout(resolve, 100));
    } finally {
        window.removeEventListener('unhandledrejection', collect);
    }

    return rejections;
};
