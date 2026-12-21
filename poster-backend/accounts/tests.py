from django.test import TestCase
from django.conf import settings
from rest_framework.test import APIClient

from accounts.models import User


class AuthenticationFormTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_public_signup_open_to_anyone_and_every_signup_is_an_owner(self):
        credentials = {'username': 'first-owner', 'password': 'A-very-Strong-pass-945!x'}
        created = self.client.post('/api/auth/signup/', credentials, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(created.data['data']['user']['role'], 'owner')

        second = self.client.post('/api/auth/signup/', {
            'username': 'second-owner', 'password': 'Another-Strong-pass-945!y',
        }, format='json')
        self.assertEqual(second.status_code, 201, second.data)
        self.assertEqual(second.data['data']['user']['role'], 'owner')
        self.assertEqual(User.objects.count(), 2)

        # a new owner can load the dashboard data
        self.client.force_authenticate(User.objects.get(username='second-owner'))
        export = self.client.get('/api/backup/export/', {'bootstrap': 1})
        self.assertEqual(export.status_code, 200)
        self.client.force_authenticate(None)

        # a client-supplied role is ignored
        third = self.client.post('/api/auth/signup/', {
            'username': 'third', 'password': 'Third-Strong-pass-945!q', 'role': 'staff',
        }, format='json')
        self.assertEqual(third.status_code, 201, third.data)
        self.assertEqual(third.data['data']['user']['role'], 'owner')

        login = self.client.post('/api/auth/login/', credentials, format='json')
        self.assertEqual(login.status_code, 200, login.data)
        self.assertTrue(login.data['data']['access'])

        self.client.force_authenticate(User.objects.get(username='first-owner'))
        staff = self.client.post('/api/auth/register/', {
            'username': 'shop-staff', 'password': 'Different-Strong-pass-945!z', 'role': 'staff',
        }, format='json')
        self.assertEqual(staff.status_code, 201, staff.data)
        self.assertEqual(staff.data['data']['role'], 'staff')


class BusinessCompanionProfileTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username='companion-owner', password='Strong-pass-123')
        self.client.force_authenticate(self.user)

    def test_rotation_state_persists_in_the_current_user_profile(self):
        companion_state = {
            'version': 1,
            'seen': {'loss': ['m01'], 'lowProfit': [], 'normal': [], 'goodProfit': []},
            'monthly': {
                'forMonth': '2027-01', 'closedMonth': '2026-12', 'displayDate': '2027-01-01',
                'category': 'loss', 'messageId': 'm01',
            },
            'daily': None,
        }
        response = self.client.patch('/api/auth/me/', {'companion_state': companion_state}, format='json')

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data['data']['companion_state'], companion_state)
        self.assertEqual(response.data['data']['business_timezone'], settings.TIME_ZONE)
        self.user.refresh_from_db()
        self.assertEqual(self.user.companion_state, companion_state)
