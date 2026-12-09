from decimal import Decimal

from django.test import TestCase
from django.utils import timezone

from core.models import Category
from dashboard.services import overview
from expenses.models import Expense, ExpenseCategory
from inventory.models import Design
from reports.services import daily_closing, monthly_report
from sales.models import Sale, SaleItem


class ReportAggregationTests(TestCase):
    def test_dashboard_daily_and_monthly_totals(self):
        category = Category.objects.create(name='Art')
        design = Design.objects.create(code='D001', name='Poster', category=category,
                                       price=Decimal('10'), quantity=4, avg_cost=Decimal('5'))
        sale = Sale.objects.create(number='S-2026-0001', date=timezone.now(), gross=Decimal('20'),
                                   discount=Decimal('2'), total=Decimal('18'), payment='Cash')
        SaleItem.objects.create(sale=sale, design=design, design_code=design.code, name=design.name,
                                category=category.name, qty=2, unit_price=Decimal('10'),
                                unit_cost=Decimal('5'), line_total=Decimal('20'))
        expense_category = ExpenseCategory.objects.create(name='Rent')
        Expense.objects.create(code='E-1001', title='Rent', category=expense_category,
                               amount=Decimal('10'), date=timezone.now())
        day = timezone.localdate().isoformat()

        dashboard = overview({'from': day, 'to': day})
        closing = daily_closing(day)
        monthly = monthly_report(timezone.localdate().strftime('%Y-%m'))

        self.assertEqual(dashboard['revenue'], '18')
        self.assertEqual(dashboard['posters_sold'], 2)
        self.assertEqual(dashboard['cogs'], '10.00')
        self.assertEqual(dashboard['expenses'], '10')
        self.assertEqual(closing['transactions'], 1)
        self.assertEqual(closing['posters_sold'], 2)
        self.assertEqual(closing['operating_profit'], '-2.00')
        self.assertEqual(monthly['net_revenue'], '18')
        self.assertEqual(monthly['expenses'], '10')
