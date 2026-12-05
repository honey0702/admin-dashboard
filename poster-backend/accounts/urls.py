from django.urls import path
from . import views

urlpatterns = [
    path('signup/', views.SignupView.as_view(), name='auth-signup'),
    path('login/', views.LoginView.as_view(), name='auth-login'),
    path('logout/', views.LogoutView.as_view(), name='auth-logout'),
    path('refresh/', views.RefreshView.as_view(), name='auth-refresh'),
    path('me/', views.MeView.as_view(), name='auth-me'),
    path('change-password/', views.ChangePasswordView.as_view(), name='auth-change-password'),
    path('register/', views.RegisterView.as_view(), name='auth-register'),
]
