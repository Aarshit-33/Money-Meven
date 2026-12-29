import { Test } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma/prisma.service';

describe('GET /health', () => {
  const queryRaw = jest.fn();
  let controller: AppController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService, { provide: PrismaService, useValue: { $queryRaw: queryRaw } }],
    }).compile();
    controller = moduleRef.get(AppController);
  });

  it('is ok when the database answers', async () => {
    queryRaw.mockResolvedValue([]);
    await expect(controller.getHealth()).resolves.toEqual({ status: 'ok' });
  });

  it('fails when the database does not answer', async () => {
    queryRaw.mockRejectedValue(new Error('no connection'));
    await expect(controller.getHealth()).rejects.toThrow('no connection');
  });
});
