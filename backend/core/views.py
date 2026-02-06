from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import get_token
from django.http import JsonResponse
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

@api_view(['GET'])
@permission_classes([AllowAny]) # Anyone needs to be able to get a CSRF token before logging in
def get_csrf_token(request):
    """
    Sets the CSRF cookie on the frontend and returns the token.
    The frontend needs to include this token in the 'X-CSRFToken' header
    for any POST/PUT/DELETE requests.
    """
    token = get_token(request)
    return JsonResponse({'csrfToken': token})

@api_view(['POST'])
@permission_classes([AllowAny]) # Anyone can attempt to log in
def login_view(request):
    """
    Standard Django session login. 
    Receives username/password, validates, and creates a secure session cookie.
    """
    username = request.data.get('username')
    password = request.data.get('password')
    
    user = authenticate(request, username=username, password=password)
    
    if user is not None:
        if user.is_active:
            login(request, user) # This creates the session cookie
            return Response({
                'status': 'success', 
                'user': {'id': user.id, 'username': user.username, 'is_staff': user.is_staff}
            })
        else:
            return Response({'error': 'Account is disabled'}, status=403)
    else:
        return Response({'error': 'Invalid credentials'}, status=401)

@api_view(['POST'])
def logout_view(request):
    """
    Logs out the current user and destroys the session.
    Requires authentication to call (default setting).
    """
    logout(request)
    return Response({'status': 'logged out'})

@api_view(['GET'])
# Uses default IsAuthenticated permission
def check_auth_status(request):
    """
    A simple endpoint for the React app to check on load if the user 
    already has a valid session.
    """
    return Response({
        'isAuthenticated': True,
        'user': {'id': request.user.id, 'username': request.user.username, 'is_staff': request.user.is_staff}
    })