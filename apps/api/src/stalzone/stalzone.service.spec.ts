import { Test, TestingModule } from '@nestjs/testing';
import { StalzoneService } from './stalzone.service.js';

describe('StalzoneService', () => {
  let service: StalzoneService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [StalzoneService],
    }).compile();

    service = module.get<StalzoneService>(StalzoneService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
