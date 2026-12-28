
import {
  Controller,
  Get,
  Param,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
  ParseEnumPipe,
  Post,
  BadRequestException,
} from '@nestjs/common';

import { StalzoneService } from './stalzone.service.js';
import { AuctionService } from './auction.service.js';
import { CatalogService } from './catalog.service.js';
import { CollectorService } from './collector.service.js';

enum AuctionOrder {
  ASC = 'asc',
  DESC = 'desc',
}

@Controller('stalzone')
export class StalzoneController {
  constructor(
    private readonly stalzoneService: StalzoneService,
    private readonly auctionService: AuctionService,
    private readonly catalogService: CatalogService,
    private readonly collectorService: CollectorService,
  ) {}

  @Get('regions')
  getRegions() {
    return this.stalzoneService.getRegions();
  }

  @Get('catalog/categories')
  getCatalogCategories() {
    return this.catalogService.getCategories();
  }

  @Get('catalog')
  getCatalogItems(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe)
    page?: number,
    @Query('limit', new DefaultValuePipe(30), ParseIntPipe)
    limit?: number,
  ) {
    return this.catalogService.getItems(
      search,
      category,
      page,
      limit,
    );
  }

  @Get('catalog/:externalId')
  getCatalogItem(
    @Param('externalId') externalId: string,
  ) {
    return this.catalogService.getItem(externalId);
  }

  @Get(':region/auction/:item/lots')
  getActiveLots(
    @Param('region') region: string,
    @Param('item') item: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe)
    offset: number,
    @Query(
      'order',
      new DefaultValuePipe(AuctionOrder.DESC),
      new ParseEnumPipe(AuctionOrder),
    )
    order: AuctionOrder,
  ) {
    return this.stalzoneService.getActiveLots(
      region,
      item,
      limit,
      offset,
      order,
    );
  }

  @Get(':region/auction/:item/history')
  async getSalesHistory(
    @Param('region') region: string,
    @Param('item') item: string,
    @Query('limit', new DefaultValuePipe(500), ParseIntPipe)
    limit: number,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    try {
      return await this.auctionService.getSalesHistory(
        region,
        item,
        limit,
        from,
        to,
      );
    } catch (error) {
      if (error instanceof Error) {
        throw new BadRequestException(error.message);
      }

      throw error;
    }
  }

  @Post(':region/auction/:item/sync')
  async syncAuction(
    @Param('region') region: string,
    @Param('item') item: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe)
    limit: number,
  ) {
    const auctionData = await this.stalzoneService.getActiveLots(
      region,
      item,
      limit,
    );

    return this.auctionService.saveAuctionSnapshot(
      region,
      item,
      auctionData,
    );
  }

  @Post('collector/initialize')
  initializeCollector() {
    return this.collectorService.initializeQueue();
  }

  @Get('collector/stats')
  getCollectorStats() {
    return this.collectorService.getQueueStats();
  }
}
