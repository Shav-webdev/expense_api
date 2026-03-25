import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExpenseCategory } from './entities/expense-category.entity';

const SEED: { slug: string; name: string; sortOrder: number }[] = [
  { slug: 'food', name: 'Food', sortOrder: 10 },
  { slug: 'transport', name: 'Transport', sortOrder: 20 },
  { slug: 'entertainment', name: 'Entertainment', sortOrder: 30 },
  { slug: 'utilities', name: 'Utilities', sortOrder: 40 },
  { slug: 'health', name: 'Health', sortOrder: 50 },
  { slug: 'other', name: 'Other', sortOrder: 99 },
];

@Injectable()
export class CategoriesService implements OnModuleInit {
  constructor(
    @InjectRepository(ExpenseCategory)
    private readonly categoriesRepo: Repository<ExpenseCategory>,
  ) {}

  async onModuleInit() {
    for (const row of SEED) {
      const exists = await this.categoriesRepo.findOne({
        where: { slug: row.slug },
      });
      if (!exists) {
        await this.categoriesRepo.save(
          this.categoriesRepo.create({
            slug: row.slug,
            name: row.name,
            sortOrder: row.sortOrder,
          }),
        );
      }
    }
  }

  findAll(): Promise<ExpenseCategory[]> {
    return this.categoriesRepo.find({ order: { sortOrder: 'ASC' } });
  }

  async findById(id: string): Promise<ExpenseCategory | null> {
    return this.categoriesRepo.findOne({ where: { id } });
  }
}
