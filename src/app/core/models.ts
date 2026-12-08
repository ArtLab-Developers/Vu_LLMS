export type Role = 'Student' | 'Instructor' | 'Admin';

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: Role;
  isActive: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Course {
  id: number;
  title: string;
  description: string;
  category: string;
  coverColor: string;
  instructorName: string;
  lessonCount: number;
  enrollmentCount: number;
  isEnrolled: boolean;
  progress: number;
  isPublished: boolean;
  createdAt: string;
  slug: string;
  tone: 'blue' | 'purple' | 'green' | 'teal' | 'navy';
  icon: 'code' | 'book';
  imageUrl: string | null;
}

export interface Lesson {
  id: number;
  title: string;
  content: string;
  videoUrl: string | null;
  sortOrder: number;
  durationMinutes: number;
  isCompleted: boolean;
}

export interface Assignment {
  id: number;
  title: string;
  description: string;
  dueDate: string;
  maxScore: number;
  myScore: number | null;
  hasSubmitted: boolean;
}

export interface CourseDetail {
  id: number;
  title: string;
  description: string;
  category: string;
  coverColor: string;
  instructorName: string;
  isEnrolled: boolean;
  progress: number;
  lessons: Lesson[];
  assignments: Assignment[];
}

export type EnrollmentStatus = 'Active' | 'Pending' | 'Completed';

export interface Enrollment {
  id: number;
  reference: string;
  courseId: number;
  courseTitle: string;
  studentId: number;
  studentName: string;
  studentEmail: string;
  planMonths: number;
  amountPaid: number;
  status: EnrollmentStatus;
  enrolledAt: string;
  progress: number;
  completedAt?: string | null;
}

export interface AdminOverview {
  totalStudents: number;
  studentsChange: number;
  activeEnrollments: number;
  enrollmentsChange: number;
  revenueThisMonth: number;
  revenueChange: number;
  courseCompletion: number;
  completionChange: number;
  pendingEnrollments: number;
  learningThisMonth: number;
  months: { label: string; enrollments: number; completions: number }[];
  popularCourses: { courseId: number; title: string; students: number }[];
  recentEnrollments: Enrollment[];
}

export interface UpcomingAssignment {
  id: number;
  title: string;
  description: string;
  courseId: number;
  courseTitle: string;
  dueDate: string;
  hasSubmitted: boolean;
  score: number | null;
}

export interface StudentOverview {
  learningHours: number;
  hoursThisWeek: number;
  weeklyMinutes: number[];
  certificates: number;
  memberSince: string;
  upcoming: UpcomingAssignment[];
}

export interface MessageResponse {
  message: string;
}

/** A lesson grouped under its module (SortOrder = module * 100 + position). */
export interface CurriculumModule {
  number: number;
  title: string;
  lessons: Lesson[];
}
