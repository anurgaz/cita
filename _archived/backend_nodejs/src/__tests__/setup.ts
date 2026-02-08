import { mockReset } from 'jest-mock-extended';
import prismaMock from '../__mocks__/prisma';

jest.mock('../lib/prisma', () => {
    return {
        __esModule: true,
        default: prismaMock,
    };
});


beforeAll(() => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.SUPERADMIN_JWT_SECRET = 'super-test-secret';
    process.env.SUPERADMIN_EMAIL = 'admin@example.com';
    process.env.SUPERADMIN_PASSWORD = 'password';
});

beforeEach(() => {
    mockReset(prismaMock);
});
