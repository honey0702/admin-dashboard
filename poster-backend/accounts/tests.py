from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User


class AuthenticationFormTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_public_signup_creates_only_the_initial_owner_and_login_works(self):
        credentials = {'username': 'first-owner', 'password': 'A-very-Strong-pass-945!x'}
        created = self.client.post('/api/auth/signup/', credentials, format='json')
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(created.data['data']['user']['role'], 'owner')

        second = self.client.post('/api/auth/signup/', {
            'username': 'unexpected-owner', 'password': 'Another-Strong-pass-945!y',
        }, format='json')
        self.assertEqual(second.status_code, 403, second.data)
        self.assertEqual(User.objects.count(), 1)

        login = self.client.post('/api/auth/login/', credentials, format='json')
        self.assertEqual(login.status_code, 200, login.data)
        self.assertTrue(login.data['data']['access'])

        self.client.force_authenticate(User.objects.get(username='first-owner'))
        staff = self.client.post('/api/auth/register/', {
            'username': 'shop-staff', 'password': 'Different-Strong-pass-945!z', 'role': 'staff',
        }, format='json')
        self.assertEqual(staff.status_code, 201, staff.data)
        self.assertEqual(staff.data['data']['role'], 'staff')
