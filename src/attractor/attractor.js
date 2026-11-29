export class AttractorType {
    static NONE = -1;
    static LORENZ = 0;
    static ROSSLER = 1;
    static AIZAWA = 2;
    static SPROTTB = 3;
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

    static AizawaEulerStep(point, dt, a = 0.95, b = 0.7, c = 0.6, d = 3.5, e = 0.25, f = 0.1) {

        const [x, y, z] = point;

        const nextPoint = [
            x + (x * (z - b) - d * y) * dt,
            y + (d * x + y * (z - b)) * dt,
            z + (c + a * z - Math.pow(z, 3) / 3 - (x * x + y * y) * (1 + e * z) + f * z * Math.pow(x, 3)) * dt,
        ];

        return nextPoint;
    }

    static SprottBEulerStep(point, dt, a = 0.4, b = 1.2, c = 1) {

        const [x, y, z] = point;

        const nextPoint = [
            x + (a * y * z) * dt,
            y + (x - b * y) * dt,
            z + (c - x * y) * dt,
        ];

        return nextPoint;
    }
}