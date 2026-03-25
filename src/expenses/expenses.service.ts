import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { ListExpensesQueryDto } from './dto/list-expenses-query.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { Expense } from './entities/expense.entity';

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense)
    private readonly expensesRepo: Repository<Expense>,
    private readonly categoriesService: CategoriesService,
  ) {}

  private normalizeDate(value: string): string {
    return value.slice(0, 10);
  }

  async create(userId: string, dto: CreateExpenseDto): Promise<Expense> {
    const category = await this.categoriesService.findById(dto.categoryId);
    if (!category) {
      throw new BadRequestException('Unknown category');
    }
    const expense = this.expensesRepo.create({
      userId,
      categoryId: dto.categoryId,
      amount: dto.amount.toFixed(2),
      date: this.normalizeDate(dto.date),
      note: dto.note ?? null,
    });
    return this.expensesRepo.save(expense);
  }

  async findAllForUser(userId: string, query: ListExpensesQueryDto): Promise<Expense[]> {
    const qb = this.expensesRepo
      .createQueryBuilder('e')
      .where('e.userId = :userId', { userId })
      .orderBy('e.date', 'DESC')
      .addOrderBy('e.createdAt', 'DESC');
    if (query.from) {
      qb.andWhere('e.date >= :from', { from: this.normalizeDate(query.from) });
    }
    if (query.to) {
      qb.andWhere('e.date <= :to', { to: this.normalizeDate(query.to) });
    }
    if (query.categoryId) {
      qb.andWhere('e.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
    }
    if (query.limit != null) {
      qb.take(query.limit);
    }
    if (query.offset != null) {
      qb.skip(query.offset);
    }
    return qb.getMany();
  }

  async findOneForUser(userId: string, id: string): Promise<Expense> {
    const expense = await this.expensesRepo.findOne({
      where: { id, userId },
    });
    if (!expense) {
      throw new NotFoundException('Expense not found');
    }
    return expense;
  }

  async updateForUser(userId: string, id: string, dto: UpdateExpenseDto): Promise<Expense> {
    const expense = await this.findOneForUser(userId, id);
    if (dto.categoryId != null) {
      const category = await this.categoriesService.findById(dto.categoryId);
      if (!category) {
        throw new BadRequestException('Unknown category');
      }
      expense.categoryId = dto.categoryId;
    }
    if (dto.amount != null) {
      expense.amount = dto.amount.toFixed(2);
    }
    if (dto.date != null) {
      expense.date = this.normalizeDate(dto.date);
    }
    if (dto.note !== undefined) {
      expense.note = dto.note;
    }
    return this.expensesRepo.save(expense);
  }

  async removeForUser(userId: string, id: string): Promise<void> {
    await this.findOneForUser(userId, id);
    await this.expensesRepo.delete({ id, userId });
  }

  async getTotalForUser(userId: string, from?: string, to?: string): Promise<{ total: number }> {
    const qb = this.expensesRepo
      .createQueryBuilder('e')
      .select('COALESCE(SUM(e.amount), 0)', 'total')
      .where('e.userId = :userId', { userId });
    if (from) {
      qb.andWhere('e.date >= :from', { from: this.normalizeDate(from) });
    }
    if (to) {
      qb.andWhere('e.date <= :to', { to: this.normalizeDate(to) });
    }
    const raw = await qb.getRawOne<{ total: string }>();
    return { total: Number(raw?.total ?? 0) };
  }
}
