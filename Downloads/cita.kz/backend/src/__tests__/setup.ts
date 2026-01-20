import { mockReset } from 'jest-mock-extended';
import prismaMock from '../__mocks__/prisma';

jest.mock('../lib/prisma', () => {
    return {
        __esModule: true,
        default: prismaMock,
    };
});

beforeEach(() => {
    mockReset(prismaMock);
});
