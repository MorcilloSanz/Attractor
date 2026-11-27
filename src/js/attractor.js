export class Attractors {

    static LorenzEulerStep(point, dt, sigma = 10, rho = 28, beta = 8 / 3) {

        const [x, y, z] = point;

        const newPoint = [
            x + sigma * (y - x) * dt,
            y + (x * (rho - z) - y) * dt,
            z + (x * y - beta * z) * dt,
        ];

        return newPoint;
    }
}