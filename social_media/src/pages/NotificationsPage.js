import React, { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@apollo/client';
import { GET_USER_NOTIFICATIONS_SAFE, LIKE_COMMENT, REPLY_TO_COMMENT, DELETE_COMMENT, DELETE_REPLY, LIKE_REPLY, COMMENT_POST } from '../graphql/mutations';
import { GetTokenFromCookie } from '../components/getToken/GetToken';
import { useNotifications } from '../context/NotificationContext';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/navbar/Navbar';
import FooterNav from '../components/footer/FooterNav';
import { Heart, MessageCircle, Trash2, Reply, MoreHorizontal } from 'lucide-react';

const NotificationsPage = () => {
  const [user, setUser] = useState(null);
  const [replyText, setReplyText] = useState({});
  const [showReplyInput, setShowReplyInput] = useState({});
  const [expandedComments, setExpandedComments] = useState({});
  const { markAsRead, refreshUnreadCount } = useNotifications();
  const navigate = useNavigate();

  // GraphQL Mutations
  const [likeComment] = useMutation(LIKE_COMMENT);
  const [replyToComment] = useMutation(REPLY_TO_COMMENT);
  const [deleteComment] = useMutation(DELETE_COMMENT);
  const [deleteReply] = useMutation(DELETE_REPLY);
  const [likeReply] = useMutation(LIKE_REPLY);
  const [commentPost] = useMutation(COMMENT_POST);

  useEffect(() => {
    const decodedUser = GetTokenFromCookie();
    setUser(decodedUser);
  }, []);

  const { data: notificationsData, loading, error, refetch } = useQuery(
    GET_USER_NOTIFICATIONS_SAFE,
    {
      variables: { userId: user?.id },
      skip: !user?.id,
      pollInterval: 10000, // Reduced polling frequency
      fetchPolicy: 'cache-and-network', // Use cache first, then network
      errorPolicy: 'all', // Don't fail completely on errors
      notifyOnNetworkStatusChange: false, // Prevent loading state changes during polling
      onCompleted: (data) => {
        console.log('Notifications data loaded:', data);
        // Debug: Log each notification to see structure
        data?.getUserNotifications?.forEach((notification, index) => {
          console.log(`Notification ${index}:`, {
            type: notification.type,
            commentId: notification.commentId,
            commentText: notification.commentText,
            hasPost: !!notification.post
          });
        });
        // Mark notifications as read when page loads
        markAsRead();
      },
      onError: (error) => {
        console.error('Error fetching notifications:', error);
        // Don't immediately show error, let it retry
      },
    }
  );

  // Mark as read when component mounts and when data changes
  useEffect(() => {
    if (notificationsData?.getUserNotifications) {
      markAsRead();
      // Refresh unread count after marking as read
      setTimeout(() => refreshUnreadCount(), 500);
    }
  }, [notificationsData, markAsRead, refreshUnreadCount]);

  const formatTimeAgo = (timestamp) => {
    const now = new Date();
    const notificationTime = new Date(timestamp);
    const diffInSeconds = Math.floor((now - notificationTime) / 1000);

    if (diffInSeconds < 60) {
      return 'Just now';
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes}m ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours}h ago`;
    } else {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days}d ago`;
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'like':
        return '❤️';
      case 'comment':
        return '💬';
      case 'comment_like':
        return '👍';
      case 'follow':
        return '👤';
      default:
        return '🔔';
    }
  };

  const handleNotificationClick = (notification) => {
    // Navigate based on notification type
    if (notification.type === 'follow') {
      navigate(`/profile/${notification.sender.id}`);
    } else if (notification.type === 'comment' && notification.post) {
      // Navigate to home page where posts are displayed
      navigate('/');
      // You can add scroll to specific post logic here if needed
    } else if (notification.type === 'like' && notification.post) {
      // Navigate to home page where posts are displayed
      navigate('/');
    }
  };

  const getNotificationMessage = (notification) => {
    const senderName = notification.sender?.name || notification.sender?.username || 'Someone';
    
    switch (notification.type) {
      case 'like':
        return `${senderName} liked your post`;
      case 'comment':
        return `${senderName} commented on your post`;
      case 'comment_like':
        return `${senderName} liked your comment`;
      case 'follow':
        return `${senderName} started following you`;
      default:
        return notification.message || 'New notification';
    }
  };

  // Handler functions for comment interactions
  const handleLikeComment = async (notification) => {
    console.log('🔥 LIKE COMMENT CLICKED!');
    console.log('Comment by:', notification.sender?.name);
    
    // For now, navigate to post where user can like the comment normally
    const postId = notification.post?.id || notification.postId;
    
    if (!postId) {
      alert('Cannot find post to like comment');
      return;
    }
    
    // Navigate to the post
    alert(`Navigating to post to like ${notification.sender?.name}'s comment...`);
    handleNotificationClick(notification);
  };

  const handleReplyToComment = async (notification) => {
    console.log('💬 REPLY TO COMMENT CLICKED!');
    
    const reply = replyText[notification.id]?.trim();
    if (!reply) {
      alert('Please enter a reply message');
      return;
    }

    const postId = notification.post?.id || notification.postId;
    const commentId = notification.commentId;
    
    if (!postId || !commentId) {
      alert('Cannot find post or comment to reply to');
      return;
    }

    try {
      console.log('🚀 Sending reply to comment...');
      
      const variables = {
        userId: user.id,
        postId: postId,
        commentId: commentId,
        text: reply
      };
      
      console.log('📤 Reply variables:', variables);
      
      const result = await replyToComment({
        variables: variables
      });
      
      console.log('✅ Reply successful:', result);
      
      // Clear reply input and hide it
      setReplyText(prev => ({ ...prev, [notification.id]: '' }));
      setShowReplyInput(prev => ({ ...prev, [notification.id]: false }));
      
      // Show success message
      alert(`✅ Reply sent to ${notification.sender?.name || notification.sender?.username || 'user'}!`);
      
      // Refetch notifications to update the UI
      refetch();
    } catch (error) {
      console.error('❌ Error replying to comment:', error);
      
      // Show detailed error
      let errorMessage = 'Failed to send reply';
      if (error.graphQLErrors && error.graphQLErrors.length > 0) {
        errorMessage += ': ' + error.graphQLErrors[0].message;
      } else if (error.networkError) {
        errorMessage += ': Network error - ' + error.networkError.message;
      } else {
        errorMessage += ': ' + error.message;
      }
      
      alert(errorMessage);
    }
  };

  const handleDeleteComment = async (notification) => {
    console.log('🗑️ DELETE COMMENT CLICKED!');
    console.log('Comment by:', notification.sender?.name);
    console.log('Current user:', user?.name);
    
    // Check if current user is the comment owner
    if (notification.sender?.id !== user?.id) {
      alert('You can only delete your own comments!');
      return;
    }
    
    // For now, navigate to post where user can delete the comment normally
    const postId = notification.post?.id || notification.postId;
    
    if (!postId) {
      alert('Cannot find post to delete comment');
      return;
    }
    
    if (!window.confirm(`Navigate to post to delete your comment: "${notification.commentText}"?`)) return;
    
    // Navigate to the post
    alert(`Navigating to post to delete your comment...`);
    handleNotificationClick(notification);
  };

  const toggleReplyInput = (notificationId) => {
    setShowReplyInput(prev => ({
      ...prev,
      [notificationId]: !prev[notificationId]
    }));
  };

  const handleReplyTextChange = (notificationId, text) => {
    setReplyText(prev => ({
      ...prev,
      [notificationId]: text
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="pt-20 pb-24 px-4">
          <div className="max-w-2xl mx-auto">
            <h1 className="text-2xl font-bold text-gray-800 mb-6">Notifications</h1>
            <div className="space-y-4">
              {[...Array(5)].map((_, index) => (
                <div key={index} className="bg-white rounded-lg p-4 shadow-sm animate-pulse">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-gray-300 rounded-full"></div>
                    <div className="flex-1">
                      <div className="h-4 bg-gray-300 rounded w-3/4 mb-2"></div>
                      <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <FooterNav />
      </div>
    );
  }

  // Only show error if there's no cached data and it's a real error
  if (error && !notificationsData && !loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="pt-20 pb-24 px-4">
          <div className="max-w-2xl mx-auto">
            <h1 className="text-2xl font-bold text-gray-800 mb-6">Notifications</h1>
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600">Error loading notifications. Please try again.</p>
              <button 
                onClick={() => refetch()}
                className="mt-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
        <FooterNav />
      </div>
    );
  }

  const notifications = notificationsData?.getUserNotifications || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="pt-20 pb-24 px-4">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-2xl font-bold text-gray-800 mb-6">Notifications</h1>
          
          {/* Show warning if there's an error but we have cached data */}
          {error && notificationsData && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
              <p className="text-yellow-700 text-sm">
                ⚠️ Connection issue detected. Showing cached notifications.
                <button 
                  onClick={() => refetch()}
                  className="ml-2 text-yellow-800 underline hover:no-underline"
                >
                  Retry
                </button>
              </p>
            </div>
          )}
          
          {notifications.length === 0 ? (
            <div className="bg-white rounded-lg p-8 text-center shadow-sm">
              <div className="text-6xl mb-4">🔔</div>
              <h2 className="text-xl font-semibold text-gray-600 mb-2">No notifications yet</h2>
              <p className="text-gray-500">When someone likes or comments on your posts, you'll see it here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow ${
                    !notification.isRead ? 'border-l-4 border-purple-500' : ''
                  }`}
                >
                  <div className="flex items-start space-x-3">
                    {/* Profile Image */}
                    <div className="flex-shrink-0">
                      {notification.sender?.profileImage ? (
                        <img
                          src={notification.sender.profileImage}
                          alt={notification.sender.name}
                          className="w-12 h-12 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-12 h-12 bg-purple-500 rounded-full flex items-center justify-center text-white font-semibold">
                          {notification.sender?.name?.charAt(0) || '?'}
                        </div>
                      )}
                    </div>

                    {/* Notification Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="text-gray-800 font-medium">
                            {getNotificationMessage(notification)}
                          </p>
                          
                          {/* Comment text if available */}
                          {notification.commentText && (
                            <div className="mt-2 p-3 bg-gray-50 rounded-lg border-l-4 border-gray-300">
                              <p className="text-gray-700 text-sm italic">
                                "{notification.commentText}"
                              </p>
                            </div>
                          )}
                          
                          <p className="text-gray-500 text-sm mt-2">
                            {formatTimeAgo(notification.createdAt)}
                          </p>

                          {/* Interactive buttons for comment notifications */}
                          {(notification.type === 'comment' || notification.commentText) && (
                            <div className="mt-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                              <div className="flex items-center space-x-3">
                                {/* Like Comment Button */}
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    console.log('Like button clicked!');
                                    handleLikeComment(notification);
                                  }}
                                  className="flex items-center space-x-2 px-4 py-2 bg-red-50 border-2 border-red-200 rounded-lg text-red-600 hover:bg-red-100 hover:border-red-400 transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer"
                                  title={`Like ${notification.sender?.name}'s comment`}
                                  type="button"
                                >
                                  <Heart className="w-5 h-5" />
                                  <span className="text-sm font-bold">❤️ Like Comment</span>
                                </button>

                                {/* Reply Button */}
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    console.log('Reply button clicked!');
                                    toggleReplyInput(notification.id);
                                  }}
                                  className="flex items-center space-x-2 px-4 py-2 bg-blue-50 border-2 border-blue-200 rounded-lg text-blue-600 hover:bg-blue-100 hover:border-blue-400 transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer"
                                  title={`Reply to ${notification.sender?.name}`}
                                  type="button"
                                >
                                  <Reply className="w-5 h-5" />
                                  <span className="text-sm font-bold">💬 Reply to Comment</span>
                                </button>

                                {/* Delete Button (only if current user made the comment) */}
                                {notification.sender?.id === user?.id && (
                                  <button
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      console.log('Delete button clicked!');
                                      handleDeleteComment(notification);
                                    }}
                                    className="flex items-center space-x-2 px-4 py-2 bg-red-50 border-2 border-red-200 rounded-lg text-red-600 hover:bg-red-100 hover:border-red-400 transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer"
                                    title="Delete your comment"
                                    type="button"
                                  >
                                    <Trash2 className="w-5 h-5" />
                                    <span className="text-sm font-bold">🗑️ Delete Comment</span>
                                  </button>
                                )}

                                {/* View Post Button */}
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    console.log('View Post button clicked!');
                                    handleNotificationClick(notification);
                                  }}
                                  className="flex items-center space-x-2 px-4 py-2 bg-purple-50 border-2 border-purple-200 rounded-lg text-purple-600 hover:bg-purple-100 hover:border-purple-400 transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer"
                                  type="button"
                                >
                                  <MoreHorizontal className="w-5 h-5" />
                                  <span className="text-sm font-bold">👁️ View Post</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {/* Reply Input */}
                          {showReplyInput[notification.id] && (
                            <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                              <p className="text-sm text-blue-700 mb-2">
                                Replying to <strong>{notification.sender?.name}</strong>:
                              </p>
                              <div className="flex space-x-2">
                                <input
                                  type="text"
                                  placeholder={`Reply to ${notification.sender?.name}...`}
                                  value={replyText[notification.id] || ''}
                                  onChange={(e) => handleReplyTextChange(notification.id, e.target.value)}
                                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                                  onKeyPress={(e) => {
                                    if (e.key === 'Enter') {
                                      handleReplyToComment(notification);
                                    }
                                  }}
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleReplyToComment(notification)}
                                  disabled={!replyText[notification.id]?.trim()}
                                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-sm transition-colors"
                                >
                                  Send Reply
                                </button>
                                <button
                                  onClick={() => setShowReplyInput(prev => ({ ...prev, [notification.id]: false }))}
                                  className="px-3 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 text-sm transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Notification Icon */}
                        <div className="flex-shrink-0 ml-3">
                          <span className="text-2xl">
                            {getNotificationIcon(notification.type)}
                          </span>
                        </div>
                      </div>

                      {/* Post thumbnail if available */}
                      {notification.post && (notification.post.imageUrl || notification.post.videoUrl) && (
                        <div className="mt-3">
                          <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-100 cursor-pointer" onClick={() => handleNotificationClick(notification)}>
                            {notification.post.imageUrl ? (
                              <img
                                src={notification.post.imageUrl}
                                alt="Post"
                                className="w-full h-full object-cover"
                              />
                            ) : notification.post.thumbnailUrl ? (
                              <img
                                src={notification.post.thumbnailUrl}
                                alt="Video thumbnail"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                                <span className="text-gray-400 text-xs">Video</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <FooterNav />
    </div>
  );
};

export default NotificationsPage;