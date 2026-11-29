import java.util.*;
// EXPECT: compile error
public class E12IfInt {
    static void f() { int a = 1; if (a) { } }
    public static void main(String[] args) { }
}
