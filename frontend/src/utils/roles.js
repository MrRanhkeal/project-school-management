import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import BadgeIcon from '@mui/icons-material/BadgeOutlined';
import SchoolIcon from '@mui/icons-material/SchoolOutlined';
import PersonIcon from '@mui/icons-material/PersonOutline';
import CastForEducationIcon from '@mui/icons-material/CastForEducationOutlined';

/** One place for how each role looks: MUI palette color, icon, short blurb. */
export const ROLE_META = {
  admin: { color: 'error', icon: AdminPanelSettingsIcon, label: 'Admin', blurb: 'Full access to every module' },
  staff: { color: 'warning', icon: BadgeIcon, label: 'Staff', blurb: 'Manages school records' },
  teacher: { color: 'info', icon: CastForEducationIcon, label: 'Teacher', blurb: 'Teaches classes and grades students' },
  student: { color: 'success', icon: SchoolIcon, label: 'Student', blurb: 'Enrolled in courses' },
  default: { color: 'primary', icon: PersonIcon, label: 'User', blurb: '' },
};

export const roleMeta = (role) => ROLE_META[role] || ROLE_META.default;
