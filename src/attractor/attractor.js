export class AttractorType {
    static NONE = -1;
    static LORENZ = 0;
    static ROSSLER = 1;
}

export class Attractors {

    static LorenzEulerStep(point, dt, sigma = 10, rho = 28, beta = 8 / 3) {

        const [x, y, z] = point;

        const nextPoint = [
            x + sigma * (y - x) * dt,
            y + (x * (rho - z) - y) * dt,
            z + (x * y - beta * z) * dt,
        ];

        return nextPoint;
    }

    static RosslerEulerStep(point, dt, a = 0.1, b = 0.1, c = 14) {

        const [x, y, z] = point;

        const nextPoint = [
            x + (-y - z) * dt,
            y + (x + a * y) * dt,
            z + (b + z * (x - c)) * dt,
        ];

        return nextPoint;
    }
}