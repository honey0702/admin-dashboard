"""Shared manual discount rule lookup and quantity eligibility."""

from core.models import DiscountRule


class DiscountRuleCodeError(ValueError):
    """A manual discount selection is malformed or unavailable."""


def resolve_discount_rule(promotion_code):
    """Resolve a stored rule id such as ``rule-3-amount``."""
    if not isinstance(promotion_code, str) or not promotion_code.startswith('rule-'):
        raise DiscountRuleCodeError('Unknown discount rule.')

    parts = promotion_code.removeprefix('rule-').split('-')
    if len(parts) not in (1, 2):
        raise DiscountRuleCodeError('Unknown discount rule.')
    try:
        buy_qty = int(parts[0])
    except (TypeError, ValueError) as exc:
        raise DiscountRuleCodeError('Unknown discount rule.') from exc

    rules = DiscountRule.objects.filter(min_qty=buy_qty, enabled=True)
    if len(parts) == 2:
        rules = rules.filter(rule_type=parts[1])
    rule = rules.first()
    if rule is None:
        raise DiscountRuleCodeError('This discount rule is unavailable.')
    return rule


def discount_rule_required_quantity(rule):
    """Number of selected posters required by a manual rule."""
    if rule.rule_type == 'free':
        return rule.min_qty + rule.free_qty
    return rule.min_qty


def discount_rule_matches_quantity(rule, selected_quantity):
    """Manual rules apply only to their one configured selected quantity."""
    return int(selected_quantity) == discount_rule_required_quantity(rule)
