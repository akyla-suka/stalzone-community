import { Test, TestingModule } from '@nestjs/testing';

import { StalzoneController } from './stalzone.controller.js';
import { StalzoneService } from './stalzone.service.js';
import { AuctionService } from './auction.service.js';
import { CatalogService } from './catalog.service.js';

describe('StalzoneController', () => {
  let controller: StalzoneController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        StalzoneController,
      ],
      providers: [
        {
          provide: StalzoneService,
          useValue: {
            getRegions: async () => [],
            getActiveLots: async () => ({
              total: 0,
              lots: [],
            }),
          },
        },
        {
          provide: AuctionService,
          useValue: {
            saveAuctionSnapshot: async () => ({
              lotsSaved: 0,
            }),
          },
        },
        {
          provide: CatalogService,
          useValue: {
            getItems: async () => ({
              items: [],
              pagination: {
                page: 1,
                limit: 30,
                total: 0,
                totalPages: 0,
              },
            }),
            getItem: async () => null,
            getCategories: async () => [],
          },
        },
      ],
    }).compile();

    controller = module.get<StalzoneController>(
      StalzoneController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});