import { Module } from '@nestjs/common';

import { StalzoneService } from './stalzone.service.js';
import { StalzoneController } from './stalzone.controller.js';
import { AuctionService } from './auction.service.js';
import { CatalogService } from './catalog.service.js';
import { CollectorService } from './collector.service.js';

@Module({
  controllers: [
    StalzoneController,
  ],
  providers: [
    StalzoneService,
    AuctionService,
    CatalogService,
    CollectorService,
  ],
  exports: [
    StalzoneService,
    AuctionService,
    CatalogService,
    CollectorService,
  ],
})
export class StalzoneModule {}